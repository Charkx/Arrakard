import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aHeader, aRecap, openSite } from '#support/render.tsx';
import { anUpcomingInhouse } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const A_MATCH = {
  matchId: 'm-1',
  matchNumber: 1,
  matchday: null,
  isFinal: false,
  durationSeconds: 1865,
  winnerTeam: 'Demacia',
  mvp: null,
  teamA: 'Demacia',
  teamB: 'Targon',
  lines: [],
};

describe('l’ancienne adresse d’un récap', () => {
  it('mène à la page de son édition, qui montre ce récap', async () => {
    const older = aRecap({ publicationId: 'r-1' });
    const latest = aRecap({ publicationId: 'r-2', risers: [] });
    openSite('/recap/r-1', {
      recapEditions: { 'r-1': 'e-1' },
      editions: {
        'e-1': {
          ...anUpcomingInhouse(),
          edition: aHeader(),
          matches: [A_MATCH],
          recaps: [latest, older],
        },
      },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'ArrakIn House #5' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Hauban' }).getAttribute('href')).toBe(
      '/player/p-hauban',
    );
  });

  it('un lien inconnu le dit, et mène au classement', async () => {
    openSite('/recap/inconnu');

    expect(await screen.findByRole('heading', { name: 'Récap introuvable' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '← Aller au classement' }).getAttribute('href')).toBe(
      '/leaderboard',
    );
  });

  it('une base injoignable donne une erreur, pas une page vide', async () => {
    openSite('/recap/r-1', { recapEditions: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('récap');
  });
});
