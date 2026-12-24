import { describe, expect, it } from 'vitest';
import { CARD_TITLES, unlockedTitles, type Career, type CardTitle } from '#domain/index.ts';
import { aCareer } from '#support/domain/career.ts';

/** Une saison où chaque valeur est au plus bas, sauf celles données. */
const season = (values: Partial<NonNullable<Career['seasonRating']>>) => ({
  seasonRating: { rating: 60, impact: 0, consistency: 0, clutch: 0, ...values },
});

/** Des parties où les morts sont trop nombreuses pour les titres de survie. */
const games = (count: number, values: Partial<Career> = {}) => ({
  games: count,
  deaths: count * 10,
  ...values,
});

describe('les titres débloqués', () => {
  it('sont 30, tous différents', () => {
    expect(new Set(CARD_TITLES.map((t) => t.id)).size).toBe(30);
    expect(CARD_TITLES).toHaveLength(30);
  });

  it('un joueur sans partie ni note n’en a aucun, pas même ceux qui demandent peu de morts', () => {
    expect(unlockedTitles(aCareer())).toEqual([]);
  });

  // Les seuils de la v1 : juste atteints, puis juste manqués.
  it.each<[CardTitle, Partial<Career>, Partial<Career>]>([
    ['rookie', games(1), {}],
    ['regular', games(10), games(9)],
    ['veteran', games(30), games(29)],
    ['colossus', games(60), games(59)],
    ['shadowblade', games(10, { kills: 50 }), games(10, { kills: 49 })],
    [
      'duelist',
      games(10, { kills: 40, deaths: 20, assists: 20 }),
      games(10, { kills: 39, deaths: 20, assists: 21 }),
    ],
    [
      'duelist',
      games(10, { kills: 40, deaths: 20, assists: 20 }),
      games(10, { kills: 40, deaths: 20, assists: 19 }),
    ],
    ['reaper', games(10, { kills: 70 }), games(10, { kills: 69 })],
    ['architect', games(10, { assists: 60 }), games(10, { assists: 59 })],
    ['kingmaker', games(10, { assists: 80 }), games(10, { assists: 79 })],
    ['wall', games(10, { deaths: 25 }), games(10, { deaths: 26 })],
    ['wall', games(5, { deaths: 0 }), games(4, { deaths: 0 })],
    ['untouchable', games(10, { deaths: 15 }), games(10, { deaths: 16 })],
    ['untouchable', games(10, { deaths: 0 }), games(9, { deaths: 0 })],
    ['phantom', games(10, { kills: 40, deaths: 20 }), games(10, { kills: 39, deaths: 20 })],
    ['phantom', games(10, { kills: 40, deaths: 20 }), games(10, { kills: 40, deaths: 21 })],
    ['hardcarry', games(20, { kills: 90, deaths: 20 }), games(20, { kills: 89, deaths: 20 })],
    ['hardcarry', games(15, { kills: 45, deaths: 10 }), games(14, { kills: 45, deaths: 10 })],
    ['ace', games(10, { kills: 60, deaths: 10 }), games(10, { kills: 59, deaths: 10 })],
    ['coldblood', season({ clutch: 80 }), season({ clutch: 79 })],
    ['closer', season({ clutch: 88 }), season({ clutch: 87 })],
    ['tempo', season({ consistency: 75 }), season({ consistency: 74 })],
    ['metronome', season({ consistency: 88 }), season({ consistency: 87 })],
    ['spearhead', season({ impact: 80 }), season({ impact: 79 })],
    ['vanguard', season({ impact: 90 }), season({ impact: 89 })],
    ['ironwill', games(20, { wins: 11 }), games(20, { wins: 10 })],
    ['ironwill', games(20, { wins: 12 }), games(19, { wins: 12 })],
    ['champion', games(100, { wins: 65 }), games(100, { wins: 64 })],
    ['dominator', games(100, { wins: 78 }), games(100, { wins: 77 })],
    ['risingstar', { eventMvps: 1 }, { eventMvps: 0 }],
    ['allstar', { eventMvps: 5 }, { eventMvps: 4 }],
    ['prodigy', season({ rating: 88 }), season({ rating: 87 })],
    ['elite', season({ rating: 90 }), season({ rating: 89 })],
    ['legend', season({ rating: 95 }), season({ rating: 94 })],
    ['nomad', { teams: ['ARK', 'VNT', 'Demacia'] }, { teams: ['ARK', 'VNT'] }],
    ['wildcard', { roles: ['TOP', 'MID', 'SUP'] }, { roles: ['TOP', 'MID'] }],
  ])('« %s » se débloque à son seuil, pas en dessous', (title, reached, missed) => {
    expect(unlockedTitles(aCareer(reached))).toContain(title);
    expect(unlockedTitles(aCareer(missed))).not.toContain(title);
  });

  it('la même équipe écrite de deux façons ne compte qu’une fois', () => {
    const career = aCareer({ teams: ['ARK', 'ark ', 'VNT'] });

    expect(unlockedTitles(career)).not.toContain('nomad');
  });

  it('sans note dans la saison active, ceux de la note restent fermés, ceux des matchs restent ouverts', () => {
    const career = aCareer({ ...games(10), seasonRating: null });

    expect(unlockedTitles(career)).toEqual(['rookie', 'regular']);
  });
});
