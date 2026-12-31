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

/** La fenêtre de Lanterne, ouverte ; `photo` est ce que la base montre au départ. */
async function openDialog({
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
  const dialog = within(await screen.findByRole('dialog', { name: 'Personnaliser ma page' }));
  await dialog.findByRole('button', { name: 'Enregistrer' });
  return dialog;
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
    const dialog = await openDialog({
      photo: URL,
      changePhoto: (shown) => {
        asked.push(shown);
        return Promise.resolve('removed');
      },
    });
    await waitFor(() => {
      expect(photos()).toBeGreaterThan(1);
    });

    fireEvent.click(await dialog.findByRole('button', { name: REMOVE }));

    expect(await dialog.findByText(/^Ta photo est retirée/)).toBeDefined();
    expect(asked).toEqual([false]);
    expect(photos()).toBe(0);
  });

  it('sans photo affichée, dit que les initiales la remplacent, une seule fois après le retrait', async () => {
    const dialog = await openDialog({ photo: URL, changePhoto: () => Promise.resolve('removed') });
    expect(await dialog.findByText(/^Elle vient de ton compte Discord/)).toBeDefined();

    fireEvent.click(await dialog.findByRole('button', { name: REMOVE }));

    await dialog.findByText('Ta photo est retirée.');
    expect(dialog.getAllByText(/initiales/).map((text) => text.textContent)).toEqual([
      'Aucune photo de toi n’est affichée sur le site. Tes initiales la remplacent.',
    ]);
    expect(dialog.queryByText(/^Elle vient de/)).toBeNull();
  });

  it('pendant l’envoi, la fenêtre ne se ferme pas et rien d’autre ne part', async () => {
    let answer: (status: PhotoStatus) => void = () => undefined;
    const dialog = await openDialog({
      changePhoto: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });
    fireEvent.click(await dialog.findByRole('button', { name: SHOW }));

    const buttons = ['Annuler', 'Enregistrer'].map((name) => dialog.getByRole('button', { name }));
    expect(buttons.map((button) => button.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
    for (const button of buttons) fireEvent.click(button);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeNull();

    answer('shown');
    await dialog.findByText('Ta photo est affichée.');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('la remet du même bouton, qui garde le focus', async () => {
    const dialog = await openDialog({});
    const button = await dialog.findByRole('button', { name: SHOW });
    button.focus();

    fireEvent.click(button);

    const remove = await dialog.findByRole('button', { name: REMOVE });
    expect(document.activeElement).toBe(remove);
    expect(photos()).toBeGreaterThan(0);
  });

  it.each([
    ['Discord n’en a pas', 'none', /pas de photo sur ton compte Discord/],
    ['Discord ne répond pas', 'unavailable', /n’a pas pu être copiée/],
  ] as const)('dit pourquoi elle ne s’affiche pas quand %s', async (_case, status, message) => {
    const dialog = await openDialog({ changePhoto: () => Promise.resolve(status) });

    fireEvent.click(await dialog.findByRole('button', { name: SHOW }));

    expect(await dialog.findByText(message)).toBeDefined();
  });

  it('garde la photo et le dit quand le serveur ne répond pas', async () => {
    const dialog = await openDialog({
      photo: URL,
      changePhoto: () => Promise.reject(new Error('réseau coupé')),
    });

    fireEvent.click(await dialog.findByRole('button', { name: REMOVE }));

    expect((await dialog.findByRole('alert')).textContent).toMatch(/n’a pas été changée/);
    expect(photos()).toBeGreaterThan(0);
  });

  it('propose de se reconnecter quand la session a expiré', async () => {
    const dialog = await openDialog({
      photo: URL,
      changePhoto: () => Promise.reject(new CommandFailed('Refus.', 'unauthenticated')),
    });

    fireEvent.click(await dialog.findByRole('button', { name: REMOVE }));

    expect(await dialog.findByRole('button', { name: /reconnecter/i })).toBeDefined();
  });

  it('ne propose rien tant que la base en ligne n’a pas les photos', async () => {
    const dialog = await openDialog({ loadPlayerPhotos: () => Promise.resolve(null) });

    expect(dialog.queryByText('Photo Discord')).toBeNull();
  });

  it('propose de réessayer quand les photos ne se lisent pas, au lieu de cacher le réglage', async () => {
    let isDown = true;
    const dialog = await openDialog({
      loadPlayerPhotos: () =>
        isDown
          ? Promise.reject(new Error('réseau coupé'))
          : Promise.resolve(new Map([['p-lanterne', URL]])),
    });
    const retry = await dialog.findByRole('button', { name: 'Réessayer' });
    isDown = false;

    fireEvent.click(retry);

    expect(await dialog.findByRole('button', { name: REMOVE })).toBeDefined();
  });
});
