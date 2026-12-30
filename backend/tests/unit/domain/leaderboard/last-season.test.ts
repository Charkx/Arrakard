import { describe, expect, it } from 'vitest';
import { groupByLastSeason } from '#domain/leaderboard/last-season.ts';

const season = (name: string, ...playerIds: string[]) => ({
  name,
  players: playerIds.map((playerId) => ({ playerId })),
});

/** Les joueurs que garde chaque saison. */
const kept = (...seasons: ReturnType<typeof season>[]) =>
  groupByLastSeason(seasons).map(({ name, players }) => [name, players.map((p) => p.playerId)]);

describe('ranger les joueurs sous leur dernière saison', () => {
  it('ne garde un joueur que dans la plus récente de ses saisons', () => {
    expect(kept(season('Saison 2', 'Amarre'), season('Saison 1', 'Amarre', 'Vigie'))).toEqual([
      ['Saison 2', ['Amarre']],
      ['Saison 1', ['Vigie']],
    ]);
  });

  it('retrouve un joueur qui a sauté une saison', () => {
    expect(
      kept(season('Saison 3', 'Amarre'), season('Saison 2', 'Foc'), season('Saison 1', 'Amarre')),
    ).toEqual([
      ['Saison 3', ['Amarre']],
      ['Saison 2', ['Foc']],
    ]);
  });

  it('laisse de côté une saison où personne n’a joué', () => {
    expect(kept(season('Saison 2'), season('Saison 1', 'Vigie'))).toEqual([
      ['Saison 1', ['Vigie']],
    ]);
  });
});
