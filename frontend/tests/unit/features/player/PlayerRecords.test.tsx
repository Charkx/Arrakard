import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayedMatch, PlayerSeason } from '#src/features/player/player.ts';
import { aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';
import { aStep } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');

/** Des matchs d'une saison qui se suivent, `wins` victoires d'abord. */
const played = (seasonId: string, date: string, count: number, wins: number, kills: number) =>
  Array.from({ length: count }, (_, i): PlayedMatch =>
    aMatch({
      matchId: `${seasonId}-${String(i)}`,
      editionId: `e-${seasonId}`,
      editionDate: date,
      seasonId,
      matchNumber: i + 1,
      result: i < wins ? 'win' : 'loss',
      kills,
      deaths: 2,
      assists: 1,
    }),
  );
const aSeason = (seasonId: string, name: string, rank: number): PlayerSeason => ({
  seasonId,
  name,
  rating,
  ranking: { position: { rank, rankedCount: 20 }, players: new Map() },
});
const S3 = aSeason('s-3', 'Saison 3', 3);
const S1 = aSeason('s-1', 'Saison 1', 1);
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: [...played('s-1', '2025-03-14', 5, 4, 5), ...played('s-3', '2026-11-20', 6, 3, 8)],
  seasons: [S3, S1],
  timeline: [
    aStep({ seasonId: 's-1', rating: 94 }),
    aStep({ seasonId: 's-3', publicationId: 'pub-2', rating: 85 }),
  ],
  ...overrides,
});
const open = async (data = page(), query = '') => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const rows = () =>
  [...screen.getByRole('region', { name: 'Ses records' }).querySelectorAll('dl > div')].map((row) =>
    row.textContent.replace(/\s/g, ' '),
  );

describe('« Ses records »', () => {
  it('donnent chaque record avec sa saison, puis ses victoires de suite', async () => {
    await open();

    expect(rows()).toEqual([
      'Meilleure note94 Saison 1',
      'Meilleur rang1er Saison 1',
      'Meilleur winrate80 % Saison 1',
      'Meilleur KDA4,5 Saison 3',
      'Victoires de suite4',
    ]);
  });

  it('se taisent un par un : ni note sans frise, ni rang sans classement', async () => {
    const { timeline: _unread, ...withoutTimeline } = page();
    await open({ ...withoutTimeline, seasons: [S3, { ...S1, ranking: undefined }] });

    expect(rows().map((row) => row.slice(0, 12))).toEqual([
      'Meilleur win',
      'Meilleur KDA',
      'Victoires de',
    ]);
  });

  it('disent combien de parties il faut quand aucune saison n’en a assez', async () => {
    await open(page({ matches: played('s-3', '2026-11-20', 2, 2, 8) }));

    expect(rows()).toEqual(['Victoires de suite2']);
    expect(
      screen.getByText('Une saison compte pour les records à partir de 5 parties.'),
    ).toBeDefined();
  });

  it('n’ont aucune ligne, seulement la règle, sans saison qui compte ni victoire', async () => {
    await open(page({ matches: played('s-3', '2026-11-20', 2, 0, 8) }));

    const records = screen.getByRole('region', { name: 'Ses records' });
    expect(records.querySelector('dl')).toBeNull();
    expect(records.textContent).toContain('à partir de 5 parties');
  });

  it('ne comptent pas zéro victoire de suite', async () => {
    await open(page({ matches: played('s-3', '2026-11-20', 5, 0, 8) }));

    expect(screen.queryByText('Victoires de suite')).toBeNull();
  });

  it.each([
    ['sous une saison', page(), '?season=s-1'],
    ['pour qui n’en a joué qu’une', page({ seasons: [S3] }), ''],
  ])('laissent la place à son rang %s', async (_case, data, query) => {
    await open(data, query);

    expect(screen.queryByRole('region', { name: 'Ses records' })).toBeNull();
    const section = screen.getByRole('region', { name: 'Sa note' });
    expect(within(section).getByRole('region', { name: 'Où se situe Lanterne' })).toBeDefined();
  });
});
