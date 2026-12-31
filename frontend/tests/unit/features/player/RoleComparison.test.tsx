import type { RolePeer } from '@arrakis/backend/domain';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryButton } from '#support/page-states.ts';
import { aMatch, aProfile, openSite, type SiteData } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');

const aPeer = (playerId: string, overrides: Partial<RolePeer> = {}): RolePeer => ({
  playerId,
  role: 'JGL',
  archived: false,
  impact: 70,
  consistency: 60,
  clutch: 66,
  games: 10,
  wins: 5,
  kills: 20,
  deaths: 10,
  assists: 20,
  ...overrides,
});
const PEERS = [
  aPeer('p-lanterne', { impact: 93, consistency: 68, clutch: 80, wins: 8, kills: 60 }),
  aPeer('p-vigie'),
];
const open = (site: SiteData = {}, { query = '', seasonCount = 1 } = {}) =>
  openSite(`/player/p-lanterne${query}`, {
    players: {
      'p-lanterne': {
        profile: aProfile(),
        matches: Array.from({ length: 6 }, (_, i) =>
          aMatch({ matchId: `m-${String(i)}`, seasonId: i < seasonCount - 1 ? 's-1' : 's-3' }),
        ),
        seasons: [
          { seasonId: 's-3', name: 'Saison 3', rating },
          { seasonId: 's-1', name: 'Saison 1', rating },
        ].slice(0, seasonCount),
      },
    },
    seasonPeers: PEERS,
    ...site,
  });
const block = async () => within(await screen.findByRole('region', { name: 'Comparé à son rôle' }));

describe('« Comparé à son rôle »', () => {
  it('dessine le joueur et la moyenne de son rôle, et dit les chiffres des deux', async () => {
    open();

    const drawing = await (await block()).findByRole('img');
    expect(drawing.getAttribute('aria-label')?.replace(/\s/g, ' ')).toBe(
      'Impact 93, moyenne 82. Consistance 68, moyenne 64. Clutch 80, moyenne 73. KDA 8,0, moyenne 6,0. Victoires 80 %, moyenne 65 %',
    );
    expect((await block()).getByText('Moyenne des junglers')).toBeDefined();
  });

  it('garde un très haut KDA dans le dessin', async () => {
    open();

    await (await block()).findByRole('img');
    // Le quatrième sommet, au bord comme le dernier repère.
    const corner = (path: string) =>
      document.querySelectorAll(path).item(0).getAttribute('d')?.split('L')[3];
    const [edge] = [...document.querySelectorAll('.pp-radar-grid')].slice(-1);
    expect(corner('.pp-radar-player')).toBe(edge?.getAttribute('d')?.split('L')[3]);
  });

  it.each([
    ['dans sa carrière, compare sa dernière saison et la nomme', '', 's-3', ', Saison 3'],
    ['sous une saison, compare celle-là', '?season=s-1', 's-1', ''],
  ])('%s', async (_case, query, seasonId, suffix) => {
    const loadSeasonPeers = vi.fn(() => Promise.resolve(PEERS));
    open({ source: { loadSeasonPeers } }, { query, seasonCount: 2 });

    expect(await (await block()).findByText(`Moyenne des junglers${suffix}`)).toBeDefined();
    expect(loadSeasonPeers).toHaveBeenCalledWith(seasonId);
  });

  it('nomme aussi sa seule saison quand il a joué hors saison : ses moyennes comptent tout', async () => {
    open({
      players: {
        'p-lanterne': {
          profile: aProfile(),
          matches: Array.from({ length: 6 }, (_, i) =>
            aMatch({ matchId: `m-${String(i)}`, seasonId: i === 0 ? null : 's-3' }),
          ),
          seasons: [{ seasonId: 's-3', name: 'Saison 3', rating }],
        },
      },
    });

    expect(await (await block()).findByText('Moyenne des junglers, Saison 3')).toBeDefined();
  });

  it('dit simplement qu’il manque des joueurs classés à son rôle', async () => {
    open({ seasonPeers: PEERS.slice(0, 1) });

    expect(
      await (await block()).findByText(/^Il faut au moins deux junglers classés/),
    ).toBeDefined();
    expect((await block()).queryByRole('img')).toBeNull();
  });

  it('dit que le classement ne se lit pas, sans gêner la page, et le relit', async () => {
    const loadSeasonPeers = vi
      .fn(() => Promise.resolve(PEERS))
      .mockRejectedValueOnce(new Error('Base injoignable'));
    open({ source: { loadSeasonPeers } });

    fireEvent.click(await retryButton());

    expect(await (await block()).findByRole('img')).toBeDefined();
    expect(screen.getByRole('region', { name: 'En moyenne par partie' })).toBeDefined();
  });

  it('ne paraît pas pour qui n’a pas de note', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aProfile({ season: null }), matches: [aMatch()] } },
    });

    await screen.findByRole('region', { name: 'Son jeu' });
    expect(screen.queryByRole('region', { name: 'Comparé à son rôle' })).toBeNull();
  });
});
