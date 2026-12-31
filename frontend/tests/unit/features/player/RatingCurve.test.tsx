import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TimelineStepView } from '#src/features/player/player.ts';
import { aProfile, openSite } from '#support/render.tsx';
import { aStep } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const FIRST = aStep();
const UP = aStep({
  publicationId: 'pub-2',
  publishedAt: '2026-11-27T21:00:00.000Z',
  editionName: 'IH #2',
  ratingBefore: 72,
  rating: 81,
  tier: 'gold',
});
const DOWN = aStep({
  publicationId: 'pub-3',
  publishedAt: '2026-12-04T21:00:00.000Z',
  editionName: 'IH #3',
  ratingBefore: 81,
  rating: 80,
  tier: 'gold',
});
/** Une étape de la saison 1. */
const OLD = aStep({
  seasonId: 's-1',
  publicationId: 'pub-0',
  publishedAt: '2025-03-14T21:00:00.000Z',
  editionName: 'IH #0',
  rating: 90,
  tier: 'elite',
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');
const SEASONS = [
  { seasonId: 's-3', name: 'Saison 3', rating },
  { seasonId: 's-1', name: 'Saison 1', rating },
];

const openCurve = async (
  timeline: readonly TimelineStepView[] | undefined,
  { query = '', seasons = SEASONS.slice(0, 1) } = {},
) => {
  openSite(`/player/p-lanterne${query}`, {
    players: {
      'p-lanterne': { profile: aProfile(), matches: [], seasons, ...(timeline && { timeline }) },
    },
  });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const curve = () => screen.queryByRole('region', { name: 'Sa progression' });
const facts = () =>
  within(curve() ?? document.body)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const written = () =>
  [...document.querySelectorAll('.pp-curve-rating')].map((text) => text.textContent);

describe('« Sa progression »', () => {
  it('dit en toutes lettres chaque étape, sa variation et le palier changé', async () => {
    await openCurve([FIRST, UP, DOWN]);

    expect(facts()).toEqual([
      'IH #1 · 20 nov. 2026 : 72, première note de la saison (Saison 3)',
      'IH #2 · 27 nov. 2026 : 81, +9, du palier Argent au palier Or',
      'IH #3 · 4 déc. 2026 : 80, -1',
    ]);
    expect(written()).toEqual(['72', '81', '80']);
    expect(document.querySelector('.pp-curve-ends')?.textContent).toBe('IH #1IH #3');
  });

  it('dit aussi une publication qui n’a rien changé', async () => {
    await openCurve([FIRST, { ...UP, rating: 72, tier: 'silver' }]);

    expect(facts()[1]).toBe('IH #2 · 27 nov. 2026 : 72, note inchangée');
  });

  it('numérote deux publications de la même édition le même jour', async () => {
    await openCurve([FIRST, { ...FIRST, publicationId: 'pub-2', ratingBefore: 72 }]);

    expect(facts().map((fact) => fact.split(' : ')[0])).toEqual([
      'IH #1 · 20 nov. 2026 (1)',
      'IH #1 · 20 nov. 2026 (2)',
    ]);
  });

  it('dans la carrière, va de la première saison à la dernière, séparées d’un trait', async () => {
    await openCurve([OLD, FIRST, UP], { seasons: SEASONS });

    expect(written()).toEqual(['90', '72', '81']);
    expect(document.querySelectorAll('.pp-curve-season')).toHaveLength(1);
  });

  it('sous une saison, ne garde que ses étapes', async () => {
    await openCurve([OLD, FIRST, UP], { seasons: SEASONS, query: '?season=s-3' });

    expect(written()).toEqual(['72', '81']);
    expect(document.querySelectorAll('.pp-curve-season')).toHaveLength(0);
  });

  it.each([
    ['d’un seul point', [FIRST]],
    ['vide', []],
    ['qui ne se lit pas', undefined],
  ])('ne paraît pas pour une frise %s', async (_case, timeline) => {
    await openCurve(timeline);

    expect(curve()).toBeNull();
    expect(screen.getByRole('region', { name: /^D’où viennent/ })).toBeDefined();
  });

  it('trop de points pour tout écrire : la dernière note, la plus haute, la plus basse', async () => {
    const ratings = Array.from({ length: 30 }, (_, i) => (i === 10 ? 92 : i === 20 ? 61 : 75));
    await openCurve(
      ratings.map((value, i) =>
        aStep({ publicationId: `pub-${String(i)}`, ratingBefore: 75, rating: value }),
      ),
    );

    expect(written()).toEqual(['75', '92', '61', '75']);
    expect(document.querySelectorAll('.pp-curve circle')).toHaveLength(30);
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await openCurve([FIRST, UP]);

    const section = screen.getByRole('region', { name: 'Progress' });
    expect(within(section).getAllByRole('listitem')[1]?.textContent).toBe(
      'IH #2 · 27 Nov 2026: 81, +9, from Silver to Gold',
    );
  });
});
