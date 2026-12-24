import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '#src/data/data-source.ts';
import { adminAuth } from '#support/edition-matches.ts';
import { aHeader, aProfile, aRecap, goBack, NOBODY, openSite, REFUSED } from '#support/render.tsx';

// Ce que toutes les pages ont en commun : l'attente, la panne et « Réessayer ».
// Les états vides de chaque page sont dans ses propres tests.

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const EDITION = {
  edition: aHeader(),
  standings: [],
  matches: [],
  participants: [],
  topRiser: null,
  cards: [],
};
const DATA = {
  players: { 'p-1': { profile: aProfile(), matches: [] } },
  editions: { 'e-1': EDITION },
  recaps: { 'r-1': aRecap() },
};

/** Chaque page publique qui lit la base : son titre pendant l'attente, et un texte une fois lue. */
const PAGES: readonly [string, string, keyof DataSource, string, RegExp][] = [
  ['l’accueil', '/', 'loadHome', 'Accueil', /Aucun événement à venir/],
  ['le classement', '/leaderboard', 'loadLeaderboard', 'Classement', /La saison commence/],
  ['les joueurs', '/players', 'loadGallery', 'Joueurs', /La saison commence/],
  ['un profil', '/player/p-1', 'loadPlayer', 'Profil', /Les Phares/],
  ['les événements', '/events', 'loadEditions', 'Événements', /Aucun événement/],
  ['une édition', '/event/e-1', 'loadEdition', 'Événement', /ArrakIn House #5/],
  ['un récap', '/recap/r-1', 'loadRecap', 'Récap', /ArrakIn House #5/],
];

const pageTitle = () => screen.getByRole('heading', { level: 1 }).textContent;
/** Ce que la page annonce ; l'adresse, affichée par l'outil de test, n'en est pas. */
const announced = () =>
  screen
    .queryAllByRole('status')
    .filter((status) => !status.matches('output'))
    .map((status) => status.textContent);
const retryButton = () => screen.findByRole('button', { name: 'Réessayer' });
const down = () => Promise.reject(new Error('Base injoignable'));
const forever = () => new Promise<never>(() => undefined);

describe.each(PAGES)('%s', (_name, address, read, title, content) => {
  it('garde son titre pendant l’attente, et la dit une seule fois', () => {
    openSite(address, { source: { [read]: forever } });

    expect(pageTitle()).toBe(title);
    expect(announced()).toEqual(['Chargement…']);
    const empty = document.querySelectorAll('.ak-empty-block');
    expect(empty.length).toBeGreaterThan(0);
    expect([...empty].every((block) => block.closest('[aria-hidden="true"]') !== null)).toBe(true);
  });

  it('garde son titre en panne, et « Réessayer » relit une seule fois', async () => {
    const reading = vi.fn(down);
    openSite(address, { ...DATA, source: { [read]: reading } });
    const retry = await retryButton();
    expect(pageTitle()).toBe(title);
    expect(screen.getByRole('alert').closest('.ak-block')).not.toBeNull();
    const before = reading.mock.calls.length;
    let answer: () => void = () => undefined;
    reading.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          answer = () => {
            reject(new Error('Toujours injoignable'));
          };
        }),
    );

    retry.focus();
    fireEvent.click(retry);
    fireEvent.click(retry);

    expect(reading).toHaveBeenCalledTimes(before + 1);
    expect(announced()).toEqual(['Chargement…']);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);

    // Le second échec se dit : c'est une nouvelle alerte.
    answer();
    expect(await screen.findByRole('alert')).toBeDefined();
    expect(document.activeElement).not.toBe(document.body);
  });

  it('s’affiche quand la base répond de nouveau, sans perdre le focus', async () => {
    const working = openSourceOf(read);
    openSite(address, { ...DATA, source: { [read]: working } });
    const retry = await retryButton();
    retry.focus();

    fireEvent.click(retry);

    expect((await screen.findAllByText(content)).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
  });
});

/** Une lecture qui échoue la première fois, puis rend les données de `DATA`. */
function openSourceOf(read: keyof DataSource) {
  const answers: Record<keyof DataSource, unknown> = {
    loadHome: { editions: [], players: [], plannedEndDate: null, lastRecap: null },
    loadLeaderboard: { seasonName: 'Saison 3', entries: [] },
    loadGallery: { seasonName: 'Saison 3', players: [] },
    loadPlayer: DATA.players['p-1'],
    loadEditions: [],
    loadEdition: EDITION,
    loadRegistrations: [],
    loadRecap: DATA.recaps['r-1'],
  };
  return vi
    .fn<() => Promise<never>>(() => Promise.resolve(answers[read] as never))
    .mockRejectedValueOnce(new Error('Base injoignable'));
}

describe('une partie de page en panne', () => {
  it('garde le profil, et « Réessayer » ne relit que le classement', async () => {
    const loadPlayer = vi.fn(() => Promise.resolve(DATA.players['p-1']));
    const loadLeaderboard = openSourceOf('loadLeaderboard');
    openSite('/player/p-1', { source: { loadPlayer, loadLeaderboard } });

    fireEvent.click(await retryButton());

    expect(await screen.findByText(/Pas encore classé/)).toBeDefined();
    expect(pageTitle()).toBe('Lanterne');
    expect(loadPlayer).toHaveBeenCalledOnce();
  });

  it('le profil lu, le classement qui charge ne se redit pas', async () => {
    openSite('/player/p-1', { ...DATA, source: { loadLeaderboard: forever } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    expect(announced()).toEqual([]);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});

describe('un profil fusionné', () => {
  it('le bouton Retour revient à la page d’avant, pas sur l’ancien lien', async () => {
    openSite('/event/e-1', {
      ...DATA,
      merged: { 'p-ancien': 'p-1' },
      editions: {
        'e-1': {
          ...EDITION,
          edition: aHeader({ type: 'external_lan', date: '2026-01-10' }),
          participants: [{ playerId: 'p-ancien', nickname: 'Vieux pseudo' }],
        },
      },
    });
    fireEvent.click(await screen.findByRole('link', { name: 'Vieux pseudo' }));
    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    goBack();

    expect(screen.getByTestId('address').textContent).toBe('/event/e-1');
  });

  it.each([
    ['vers lui-même', { 'p-a': 'p-a' }],
    ['en rond', { 'p-a': 'p-b', 'p-b': 'p-a' }],
  ])('un renvoi %s donne « introuvable », sans boucle', async (_case, merged) => {
    openSite('/player/p-a', { merged });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('un renvoi vers un joueur archivé donne « introuvable »', async () => {
    openSite('/player/p-ancien', { merged: { 'p-ancien': 'p-archive' } });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });
});

describe('la connexion', () => {
  it('garde son titre pendant l’attente', () => {
    openSite('/login', { auth: { ...NOBODY, currentUser: forever } });

    expect(pageTitle()).toBe('Connexion');
    expect(announced()).toEqual(['Chargement…']);
  });

  it('« Réessayer » relit le compte, et dit un second échec', async () => {
    const currentUser = vi
      .fn(() => Promise.resolve(null))
      .mockRejectedValueOnce(new Error('réseau coupé'))
      .mockRejectedValueOnce(new Error('réseau coupé'));
    openSite('/login', { auth: { ...NOBODY, currentUser } });

    fireEvent.click(await retryButton());
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(await retryButton());

    expect(await screen.findByRole('button', { name: 'Se connecter avec Discord' })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(currentUser).toHaveBeenCalledTimes(3);
  });
});

describe('l’espace admin', () => {
  it.each([
    ['l’accueil', '/admin', 'editions', 'Espace admin'],
    ['une édition', '/admin/editions/e-1', 'editionForm', 'Modifier l’édition'],
    ['la saisie', '/admin/editions/e-1/match', 'editionForm', 'Saisir un match'],
    ['la correction', '/admin/editions/e-1/match/m-1', 'editionForm', 'Corriger un match'],
    ['les équipes', '/admin/teams', 'rosters', 'Équipes'],
    ['les profils', '/admin/profiles', 'profiles', 'Profils'],
  ] as const)(
    '%s garde son titre en attente et en panne, puis « Réessayer » relit',
    async (_name, address, read, title) => {
      const reading = vi.fn(down);
      const admin = {
        ...REFUSED,
        activeSeason: () => Promise.resolve(null),
        ratingRules: () => Promise.resolve('v1' as const),
        [read]: reading,
      };
      openSite(address, { auth: adminAuth, admin });
      expect(pageTitle()).toContain(title);
      expect(announced()).toEqual(['Chargement…']);
      const retry = await retryButton();
      expect(pageTitle()).toContain(title);
      reading.mockImplementation(forever);

      fireEvent.click(retry);
      fireEvent.click(retry);

      expect(announced()).toEqual(['Chargement…']);
      expect(document.activeElement).not.toBe(document.body);
      await waitFor(() => {
        expect(reading).toHaveBeenCalledTimes(2);
      });
    },
  );
});
