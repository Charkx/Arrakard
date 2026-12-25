import { describe, expect, it } from 'vitest';
import type { Facts, PublicationFact } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import { E1_E2_RATING_RULES, V1_RATING_RULES, type RatingRules } from '#domain/rating/rules.ts';
import { anEdition, facts, type PerfSpec } from '#support/domain/facts.ts';

const strong = (playerId: string): PerfSpec => ({ playerId, kills: 12, deaths: 1, assists: 9 });
const fair = (playerId: string): PerfSpec => ({ playerId, kills: 5, deaths: 3, assists: 5 });
const weak = (playerId: string): PerfSpec => ({
  playerId,
  result: 'loss',
  kills: 0,
  deaths: 9,
  assists: 1,
});
const times = (count: number, perfs: PerfSpec[]) => Array.from({ length: count }, () => perfs);

/** Une publication par groupe de matchs, dans l'ordre donné. */
const published = (base: Facts, ...groups: (readonly string[])[]): Facts => ({
  ...base,
  publications: groups.map((matchIds, i): PublicationFact => ({
    id: `p${String(i + 1)}`,
    editionId: base.matches.find((m) => m.id === matchIds[0])?.editionId ?? '',
    publishedAt: `2026-03-0${String(i + 1)}T20:00:00.000Z`,
    matchIds,
  })),
});

/** Une publication par édition, dans l'ordre donné. */
const publishedByEdition = (base: Facts): Facts =>
  published(
    base,
    ...base.editions.map(({ id }) =>
      base.matches.filter((m) => m.editionId === id).map((m) => m.id),
    ),
  );

const reviewsOf = (base: Facts, rules: RatingRules = V1_RATING_RULES) =>
  project(base, rules).seasonReviews;
const reviewOf = (playerId: string, base: Facts, seasonId = 's1') =>
  reviewsOf(base).find((r) => r.playerId === playerId && r.seasonId === seasonId);

describe('le bilan de saison', () => {
  it('manque pour un joueur sans match dans la saison', () => {
    const base = facts(
      anEdition('e1', {}, [[fair('zephyr')]]),
      anEdition('e2', { seasonId: 's2' }, [[fair('sirocco')]]),
      anEdition('off', { seasonId: null }, [[fair('mistral')]]),
    );

    expect(reviewsOf(base).map((r) => [r.seasonId, r.playerId])).toEqual([
      ['s1', 'zephyr'],
      ['s2', 'sirocco'],
    ]);
  });

  it('part de la note après la première étape de la frise, comme « Meilleure progression »', () => {
    const base = publishedByEdition(
      facts(
        anEdition('e1', {}, times(5, [fair('zephyr')])),
        anEdition('e2', { date: '2026-02-01' }, times(10, [strong('zephyr')])),
      ),
    );

    expect(reviewOf('zephyr', base)?.startRating).toBe(68);
  });

  it('n’a pas de note de départ sans étape de frise', () => {
    const base = facts(anEdition('e1', {}, times(5, [fair('zephyr')])));

    expect(reviewOf('zephyr', base)?.startRating).toBeNull();
  });

  it('part de la première étape de sa saison, pas d’une autre', () => {
    const base = publishedByEdition(
      facts(
        anEdition('past', { date: '2025-01-01' }, times(5, [weak('zephyr')])),
        anEdition('now', { seasonId: 's2' }, times(5, [fair('zephyr')])),
      ),
    );

    expect(reviewOf('zephyr', base, 's2')?.startRating).toBe(68);
  });
});

describe('la meilleure édition du bilan', () => {
  const games = (editionId: string, from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${editionId}-m${String(from + i)}`);

  it('est celle où sa note a le plus monté', () => {
    const base = publishedByEdition(
      facts(
        anEdition('e1', {}, times(5, [fair('zephyr')])),
        anEdition('e2', { date: '2026-02-01' }, [[weak('zephyr')]]),
        anEdition('e3', { date: '2026-02-08' }, times(10, [strong('zephyr')])),
        anEdition('e4', { date: '2026-02-15' }, [[strong('zephyr')]]),
      ),
    );

    expect(reviewOf('zephyr', base)?.bestEdition?.editionId).toBe('e3');
  });

  it('a pour gain ce que la note a pris, la première étape servant de départ', () => {
    const base = publishedByEdition(
      facts(
        anEdition('e1', {}, times(5, [fair('zephyr')])),
        anEdition('e2', { date: '2026-02-01' }, times(10, [strong('zephyr')])),
      ),
    );

    // 68 après la première, 99 à la fin : l'exemple de « Meilleure progression ».
    expect(reviewOf('zephyr', base)?.bestEdition).toEqual({ editionId: 'e2', gain: 31 });
  });

  it('additionne les publications d’une ligue, sans ce qu’une autre soirée a changé entre elles', () => {
    const base = published(
      facts(
        anEdition('start', {}, times(5, [fair('zephyr')])),
        anEdition('league', { date: '2026-02-01' }, times(4, [strong('zephyr')])),
        anEdition('party', { date: '2026-02-05' }, [[weak('zephyr')]]),
      ),
      games('start', 1, 5),
      games('league', 1, 2),
      games('party', 1, 1),
      games('league', 3, 4),
    );

    // La note passe de 68 à 80, retombe à 71, puis finit à 83.
    expect(reviewOf('zephyr', base)?.bestEdition).toEqual({ editionId: 'league', gain: 24 });
  });

  it('est la première publiée à gain égal', () => {
    const base = published(
      facts(
        anEdition('start', {}, times(5, [fair('zephyr')])),
        anEdition('e1', { date: '2026-02-01' }, [[strong('zephyr')]]),
        anEdition('e2', { date: '2026-02-08' }, [[strong('zephyr')]]),
      ),
      games('start', 1, 5),
      games('e2', 1, 1),
      games('e1', 1, 1),
    );

    // 68, puis 74, puis 80.
    expect(reviewOf('zephyr', base)?.bestEdition).toEqual({ editionId: 'e2', gain: 6 });
  });

  it('compte la suite de la première édition, sans sa première publication', () => {
    const base = published(
      facts(
        anEdition('league', {}, [...times(5, [fair('zephyr')]), ...times(10, [strong('zephyr')])]),
      ),
      games('league', 1, 5),
      games('league', 6, 15),
    );

    expect(reviewOf('zephyr', base)?.bestEdition).toEqual({ editionId: 'league', gain: 31 });
  });

  it('ne donne aucun gain à la première étape, même après un match sans publication', () => {
    const base = published(
      facts(
        anEdition('old', {}, times(5, [fair('zephyr')])),
        anEdition('e1', { date: '2026-02-01' }, times(10, [strong('zephyr')])),
      ),
      games('e1', 1, 10),
    );

    expect(reviewOf('zephyr', base)).toMatchObject({ startRating: 99, bestEdition: null });
  });

  it('manque si aucune édition ne fait monter la note', () => {
    const base = publishedByEdition(
      facts(
        anEdition('e1', {}, times(5, [strong('zephyr')])),
        anEdition('e2', { date: '2026-02-01' }, times(5, [weak('zephyr')])),
      ),
    );

    expect(reviewOf('zephyr', base)?.bestEdition).toBeNull();
  });
});

describe('le rang du bilan', () => {
  it('est celui de la saison, sur le nombre de joueurs classés', () => {
    const base = facts(
      anEdition('e1', {}, times(5, [fair('sirocco'), strong('zephyr'), weak('mistral')])),
      anEdition('e2', {}, [[strong('autan')]]),
    );

    expect(reviewOf('sirocco', base)?.position).toEqual({ rank: 2, rankedPlayers: 3 });
  });

  it('manque sous les cinq parties du classement', () => {
    const base = facts(anEdition('e1', {}, times(4, [strong('zephyr')])));

    expect(reviewOf('zephyr', base)?.position).toBeNull();
  });

  it('donne le premier rang au champion de la saison', () => {
    const { seasonReviews, seasonRewards } = project(
      facts(anEdition('e1', {}, times(5, [strong('sirocco'), strong('autan')]))),
      V1_RATING_RULES,
    );

    const first = seasonReviews.find((r) => r.position?.rank === 1);

    expect(seasonRewards.find((r) => r.kind === 'seasonChampion')).toMatchObject({
      playerId: first?.playerId,
    });
  });
});

describe('les titres de MVP du bilan', () => {
  it('sont ceux de la saison, zéro compris', () => {
    const mvp = { eventMvpPlayerId: 'zephyr' };
    const base = facts(
      anEdition('e1', mvp, [[fair('zephyr'), fair('sirocco')]]),
      anEdition('e2', mvp, [[fair('zephyr')]]),
      anEdition('e3', { ...mvp, seasonId: 's2' }, [[fair('zephyr')]]),
      anEdition('off', { ...mvp, seasonId: null }, [[fair('zephyr')]]),
    );

    expect(reviewOf('zephyr', base)?.eventMvpTitles).toBe(2);
    expect(reviewOf('sirocco', base)?.eventMvpTitles).toBe(0);
  });

  it('comptent une édition hors de la note, qui ne donne pourtant pas de bilan à elle seule', () => {
    const reviews = reviewsOf(
      facts(
        anEdition('e1', {}, [[fair('zephyr')]]),
        anEdition('e2', { type: 'inhouse', eventMvpPlayerId: 'zephyr' }, [
          [fair('zephyr'), fair('sirocco')],
        ]),
      ),
      E1_E2_RATING_RULES,
    );

    expect(reviews.map((r) => [r.playerId, r.eventMvpTitles])).toEqual([['zephyr', 1]]);
  });
});
