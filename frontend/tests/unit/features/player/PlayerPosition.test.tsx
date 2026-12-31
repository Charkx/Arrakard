import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { announced, forever, retryButton } from '#support/page-states.ts';
import { aMatch, anEntry, aPlayerPage, aProfile, openSite } from '#support/render.tsx';
import { aStep } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const lanterne = { profile: aProfile(), matches: [aMatch()] };

describe('où se situe le joueur', () => {
  const entries = [
    anEntry({ playerId: 'p-hauban', nickname: 'Hauban', rating: 91, tier: 'elite' }),
    anEntry({ playerId: 'p-misaine', nickname: 'Misaine', rating: 86, tier: 'gold' }),
    anEntry({ playerId: 'p-lanterne', nickname: 'Lanterne', rating: 80, tier: 'gold' }),
    anEntry({ playerId: 'p-vigie', nickname: 'Vigie', rating: 75 }),
    anEntry({ playerId: 'p-mousse', nickname: 'Mousse', rating: 85, tier: 'gold', games: 4 }),
  ];
  const timeline = [aStep({ rating: 84 }), aStep({ publicationId: 'pub-2', rating: 80 })];
  const open = (playerId: string, nickname: string, steps: typeof timeline | null = timeline) =>
    openSite(`/player/${playerId}`, {
      leaderboard: { seasonName: 'Saison 3', entries, teamColors: [] },
      players: {
        [playerId]: {
          profile: aProfile({ playerId, nickname }),
          matches: [],
          ...(steps && { timeline: steps }),
        },
      },
    });
  const rows = () =>
    [...document.querySelectorAll('.pp-figures > div')].map((row) => row.textContent);

  it('donne son rang, ses deux voisins et sa meilleure note', async () => {
    open('p-lanterne', 'Lanterne');

    const section = await screen.findByRole('region', { name: 'Où se situe Lanterne' });
    const above = await within(section).findByRole('link', { name: 'Misaine' });
    expect(above.getAttribute('href')).toBe('/player/p-misaine');
    expect(rows()).toEqual([
      'Rang actuel3e sur 4',
      'Juste au-dessusMisaine· 86',
      'Juste en dessousVigie· 75',
      'Meilleure note84',
    ]);
  });

  it.each([
    ['premier', 'p-hauban', 'Hauban', ['Rang actuel1er sur 4', 'Juste en dessousMisaine· 86']],
    ['dernier', 'p-vigie', 'Vigie', ['Rang actuel4e sur 4', 'Juste au-dessusLanterne· 80']],
  ])(
    'au %s du classement, ne montre que le voisin qui existe',
    async (_case, id, name, expected) => {
      open(id, name);

      await screen.findByText('Rang actuel');
      expect(rows().slice(0, -1)).toEqual(expected);
    },
  );

  it('tait la meilleure note quand la frise ne se lit pas', async () => {
    open('p-lanterne', 'Lanterne', null);

    await screen.findByText('Rang actuel');
    expect(screen.queryByText('Meilleure note')).toBeNull();
  });

  it('dit qu’un joueur sous le minimum de parties n’est pas encore classé', async () => {
    open('p-mousse', 'Mousse');

    expect(await screen.findByText(/Pas encore classé : il faut 5 parties/)).toBeDefined();
    expect(rows()).toEqual([]);
  });

  it('garde le profil quand le classement n’a pas pu être chargé', async () => {
    openSite('/player/p-lanterne', {
      leaderboard: 'fails',
      players: { 'p-lanterne': lanterne },
    });

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Le classement n’a pas pu être chargé',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'D’où viennent ses 80 points' })).toBeDefined();
  });

  it('« Réessayer » ne relit que le classement', async () => {
    const loadPlayer = vi.fn(() => Promise.resolve(aPlayerPage(lanterne)));
    const loadLeaderboard = vi
      .fn(() => Promise.resolve({ seasonName: 'Saison 3', entries: [], teamColors: [] }))
      .mockRejectedValueOnce(new Error('Base injoignable'));
    openSite('/player/p-lanterne', { source: { loadPlayer, loadLeaderboard } });

    fireEvent.click(await retryButton());

    expect(await screen.findByText(/Pas encore classé/)).toBeDefined();
    expect(loadPlayer).toHaveBeenCalledOnce();
  });

  it('le profil lu, le classement qui charge ne se redit pas', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': lanterne },
      source: { loadLeaderboard: forever },
    });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    expect(announced()).toEqual([]);
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open('p-lanterne', 'Lanterne');

    await screen.findByText('Just above');
    expect(screen.getByRole('region', { name: 'Where Lanterne stands' })).toBeDefined();
  });
});
