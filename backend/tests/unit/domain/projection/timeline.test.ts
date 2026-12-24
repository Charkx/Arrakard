import { describe, expect, it } from 'vitest';
import type { Facts, PublicationFact } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import { V1_RATING_RULES } from '#domain/rating/rules.ts';
import { anEdition, facts, type PerfSpec } from '#support/domain/facts.ts';

const strong = (playerId: string): PerfSpec => ({ playerId, kills: 12, deaths: 1, assists: 9 });
const weak = (playerId: string): PerfSpec => ({
  playerId,
  result: 'loss',
  kills: 0,
  deaths: 9,
  assists: 1,
});
const times = (count: number, perfs: PerfSpec[]) => Array.from({ length: count }, () => perfs);

const aPublication = (
  id: string,
  editionId: string,
  day: number,
  matchNumbers: number[],
): PublicationFact => ({
  id,
  editionId,
  publishedAt: `2026-03-0${String(day)}T20:00:00.000Z`,
  matchIds: matchNumbers.map((n) => `${editionId}-m${String(n)}`),
});

const projected = (base: Facts, ...publications: PublicationFact[]) =>
  project({ ...base, publications }, V1_RATING_RULES);

describe('la frise d’un joueur', () => {
  it('a une étape par publication où il a joué, avec sa note avant et après', () => {
    const { timeline } = projected(
      facts(
        anEdition('e1', {}, [...times(8, [strong('zephyr')]), [strong('sirocco')]]),
        anEdition('e2', { date: '2026-02-01' }, times(8, [weak('zephyr')])),
      ),
      aPublication('p1', 'e1', 1, [1, 2, 3, 4, 5, 6, 7, 8]),
      aPublication('p2', 'e1', 2, [9]),
      aPublication('p3', 'e2', 3, [1, 2, 3, 4, 5, 6, 7, 8]),
    );

    const own = timeline.filter((step) => step.playerId === 'zephyr');
    expect(own.map((step) => step.publicationId)).toEqual(['p1', 'p3']);
    const [first, second] = own;
    expect(first?.ratingBefore).toBeNull();
    expect(second?.ratingBefore).toBe(first?.rating.rating);
    expect(second?.rating.rating).toBeLessThan(first?.rating.rating ?? 0);
  });

  it('finit sur la note de saison du joueur', () => {
    const { timeline, seasonRatings } = projected(
      facts(anEdition('e1', {}, [[strong('zephyr')], [weak('zephyr')], [strong('zephyr')]])),
      aPublication('p1', 'e1', 1, [1]),
      aPublication('p2', 'e1', 2, [2, 3]),
    );

    expect(timeline.at(-1)?.rating).toEqual(seasonRatings[0]?.rating);
  });

  it('garde ce que la carte montrait : rôle, parties, éditions et champions', () => {
    const { timeline } = projected(
      facts(
        anEdition('e1', {}, [
          [{ ...strong('zephyr'), role: 'TOP', champion: 'Ornn' }],
          [{ ...strong('zephyr'), role: 'TOP', champion: 'Ornn' }],
        ]),
        anEdition('e2', { date: '2026-02-01' }, [
          [{ ...strong('zephyr'), role: 'MID', champion: 'Ahri' }],
        ]),
      ),
      aPublication('p1', 'e1', 1, [1, 2]),
      aPublication('p2', 'e2', 2, [1]),
    );

    expect(
      timeline.map(({ dominantRole, games, editionsPlayed, topChampions }) => ({
        dominantRole,
        games,
        editionsPlayed,
        topChampions,
      })),
    ).toEqual([
      { dominantRole: 'TOP', games: 2, editionsPlayed: 1, topChampions: ['Ornn'] },
      { dominantRole: 'TOP', games: 3, editionsPlayed: 2, topChampions: ['Ornn', 'Ahri'] },
    ]);
  });

  it('repart de zéro à chaque saison', () => {
    const { timeline } = projected(
      facts(
        anEdition('e1', { seasonId: 's1' }, [[strong('zephyr')]]),
        anEdition('e2', { seasonId: 's2', date: '2026-02-01' }, [[strong('zephyr')]]),
      ),
      aPublication('p1', 'e1', 1, [1]),
      aPublication('p2', 'e2', 2, [1]),
    );

    expect(timeline.map(({ seasonId, ratingBefore }) => [seasonId, ratingBefore])).toEqual([
      ['s1', null],
      ['s2', null],
    ]);
  });

  it('compte dans « avant » un match qui n’a pas de publication', () => {
    const { timeline } = projected(
      facts(anEdition('e1', {}, [[weak('zephyr')], [strong('zephyr')]])),
      aPublication('p1', 'e1', 1, [2]),
    );

    expect(timeline).toHaveLength(1);
    expect(timeline[0]?.ratingBefore).not.toBeNull();
    expect(timeline[0]?.games).toBe(2);
  });

  it('n’a pas d’étape pour une édition hors saison', () => {
    const { timeline } = projected(
      facts(anEdition('e1', { seasonId: null }, [[strong('zephyr')]])),
      aPublication('p1', 'e1', 1, [1]),
    );

    expect(timeline).toEqual([]);
  });
});
