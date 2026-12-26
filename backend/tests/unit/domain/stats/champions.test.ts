import { describe, expect, it } from 'vitest';
import { aPerformance } from '#support/domain/builders.ts';
import { cardChampions, mostPlayedChampions } from '#domain/stats/champions.ts';

/** Une performance avec ce champion. */
const playing = (champion: string, overrides: Parameters<typeof aPerformance>[0] = {}) => ({
  champion,
  ...aPerformance(overrides),
});

describe('mostPlayedChampions', () => {
  it('un joueur sans partie n’a joué aucun champion', () => {
    expect(mostPlayedChampions([])).toEqual([]);
  });

  it('range les champions du plus joué au moins joué, puis par ordre alphabétique', () => {
    const played = ['Zyra', 'Ornn', 'Gnar', 'Ornn'].map((champion) => playing(champion));

    const champions = mostPlayedChampions(played);

    expect(champions.map((c) => [c.champion, c.games])).toEqual([
      ['Ornn', 2],
      ['Gnar', 1],
      ['Zyra', 1],
    ]);
  });

  it('calcule le KDA d’un champion sur ses totaux, jamais en moyenne par match', () => {
    // Par match : 10 puis 1, soit 5,5 de moyenne. Sur les totaux : 15 / 6.
    const played = [
      playing('Ornn', { result: 'win', kills: 4, deaths: 1, assists: 6 }),
      playing('Ornn', { result: 'loss', kills: 2, deaths: 5, assists: 3 }),
      playing('Gnar', { result: 'win', kills: 9, deaths: 0, assists: 9 }),
    ];

    const [ornn] = mostPlayedChampions(played);

    expect(ornn).toMatchObject({ wins: 1, losses: 1, winrate: 50, kda: 2.5 });
  });
});

describe('cardChampions', () => {
  it('une carte montre les trois champions les plus joués, dans leur ordre', () => {
    const played = ['Zyra', 'Ornn', 'Gnar', 'Ornn', 'Ashe'].map((champion) => playing(champion));

    expect(cardChampions(played)).toEqual(['Ornn', 'Ashe', 'Gnar']);
  });

  it('en montre moins quand le joueur en a joué moins', () => {
    expect(cardChampions([playing('Ornn')])).toEqual(['Ornn']);
  });

  it('n’en montre aucun sans partie', () => {
    expect(cardChampions([])).toEqual([]);
  });
});
