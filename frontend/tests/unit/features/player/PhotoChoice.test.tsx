import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed } from '#src/data/admin-source.ts';
import type { AuthSource, PhotoStatus } from '#src/data/auth-source.ts';
import type { DataSource } from '#src/data/data-source.ts';
import { aGalleryPlayer, aGallerySeason, aProfile, NOBODY, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const URL = 'https://base.test/photo-1.webp';
const REMOVE = 'Retirer ma photo';
const SHOW = 'Afficher ma photo Discord';

/** Le panneau de Lanterne, ouvert ; `photo` est ce que la base montre au départ. */
async function openPanel({
  photo = null,
  changePhoto = () => Promise.resolve('shown'),
  loadPlayerPhotos,
}: {
  photo?: string | null;
  changePhoto?: (shown: boolean) => Promise<PhotoStatus>;
  loadPlayerPhotos?: DataSource['loadPlayerPhotos'];
}) {
  let current = photo;
  const auth: AuthSource = {
    ...NOBODY,
    hasSavedSession: () => true,
    currentUser: () =>
      Promise.resolve({ accountId: 'u-1', name: 'Gardien', role: 'member', adminExpired: false }),
    myCard: () =>
      Promise.resolve({ playerId: 'p-lanterne', nickname: 'Lanterne', seasonRating: null }),
    myCustomization: () =>
      Promise.resolve({ look: { title: null, background: null }, riotAccounts: [] }),
    changePhoto: async (shown) => {
      const status = await changePhoto(shown);
      current = status === 'shown' ? URL : null;
      return status;
    },
  };
  openSite('/player/p-lanterne', {
    players: {
      'p-lanterne': {
        profile: aProfile(),
        matches: [],
        customization: {
          look: { title: null, background: null },
          mainRiotId: null,
          career: {
            games: 1,
            wins: 0,
            kills: 0,
            deaths: 1,
            assists: 0,
            roles: ['JGL'],
            teams: [],
            eventMvps: 0,
            seasonRating: null,
          },
        },
      },
    },
    auth,
    source: {
      loadPlayerPhotos:
        loadPlayerPhotos ??
        (() => Promise.resolve(new Map(current === null ? [] : [['p-lanterne', current]]))),
    },
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Personnaliser' }));
  const panel = within(await screen.findByRole('region', { name: 'Personnaliser ma carte' }));
  await panel.findByRole('button', { name: 'Enregistrer' });
  return panel;
}
const photos = () => document.querySelectorAll(`img[src="${URL}"]`).length;

describe('la photo que la connexion vient de copier', () => {
  it('apparaît sans recharger la page, même si les photos ont été lues avant', async () => {
    let signIn: () => void = () => undefined;
    const signedIn = new Promise<void>((resolve) => {
      signIn = resolve;
    });
    let isCopied = false;
    openSite('/players', {
      gallery: {
        teamColors: [],
        seasons: [
          aGallerySeason({
            players: [aGalleryPlayer({ playerId: 'p-lanterne', nickname: 'Lanterne' })],
          }),
        ],
      },
      auth: {
        ...NOBODY,
        hasSavedSession: () => true,
        currentUser: async () => {
          await signedIn;
          isCopied = true;
          return { accountId: 'u-1', name: 'Gardien', role: 'member', adminExpired: false };
        },
      },
      source: {
        loadPlayerPhotos: () => Promise.resolve(new Map(isCopied ? [['p-lanterne', URL]] : [])),
      },
    });
    await screen.findAllByText('LA');
    expect(photos()).toBe(0);

    signIn();

    await waitFor(() => {
      expect(photos()).toBeGreaterThan(0);
    });
  });
});

describe('choisir de montrer sa photo Discord', () => {
  it('« Retirer ma photo » l’enlève de toute la page, sans attendre « Enregistrer »', async () => {
    const asked: boolean[] = [];
    const panel = await openPanel({
      photo: URL,
      changePhoto: (shown) => {
        asked.push(shown);
        return Promise.resolve('removed');
      },
    });
    await waitFor(() => {
      expect(photos()).toBeGreaterThan(1);
    });

    fireEvent.click(await panel.findByRole('button', { name: REMOVE }));

    expect(await panel.findByText(/^Ta photo est retirée/)).toBeDefined();
    expect(asked).toEqual([false]);
    expect(photos()).toBe(0);
  });

  it('la remet du même bouton, qui garde le focus', async () => {
    const panel = await openPanel({});
    const button = await panel.findByRole('button', { name: SHOW });
    button.focus();

    fireEvent.click(button);

    const remove = await panel.findByRole('button', { name: REMOVE });
    expect(document.activeElement).toBe(remove);
    expect(photos()).toBeGreaterThan(0);
  });

  it.each([
    ['Discord n’en a pas', 'none', /pas de photo sur ton compte Discord/],
    ['Discord ne répond pas', 'unavailable', /n’a pas pu être copiée/],
  ] as const)('dit pourquoi elle ne s’affiche pas quand %s', async (_case, status, message) => {
    const panel = await openPanel({ changePhoto: () => Promise.resolve(status) });

    fireEvent.click(await panel.findByRole('button', { name: SHOW }));

    expect(await panel.findByText(message)).toBeDefined();
  });

  it('garde la photo et le dit quand le serveur ne répond pas', async () => {
    const panel = await openPanel({
      photo: URL,
      changePhoto: () => Promise.reject(new Error('réseau coupé')),
    });

    fireEvent.click(await panel.findByRole('button', { name: REMOVE }));

    expect((await panel.findByRole('alert')).textContent).toMatch(/n’a pas été changée/);
    expect(photos()).toBeGreaterThan(0);
  });

  it('propose de se reconnecter quand la session a expiré', async () => {
    const panel = await openPanel({
      photo: URL,
      changePhoto: () => Promise.reject(new CommandFailed('Refus.', 'unauthenticated')),
    });

    fireEvent.click(await panel.findByRole('button', { name: REMOVE }));

    expect(await panel.findByRole('button', { name: /reconnecter/i })).toBeDefined();
  });

  it('ne propose rien tant que la base en ligne n’a pas les photos', async () => {
    const panel = await openPanel({ loadPlayerPhotos: () => Promise.resolve(null) });

    expect(panel.queryByText('Photo Discord')).toBeNull();
  });

  it('propose de réessayer quand les photos ne se lisent pas, au lieu de cacher le réglage', async () => {
    let isDown = true;
    const panel = await openPanel({
      loadPlayerPhotos: () =>
        isDown
          ? Promise.reject(new Error('réseau coupé'))
          : Promise.resolve(new Map([['p-lanterne', URL]])),
    });
    const retry = await panel.findByRole('button', { name: 'Réessayer' });
    isDown = false;

    fireEvent.click(retry);

    expect(await panel.findByRole('button', { name: REMOVE })).toBeDefined();
  });
});
