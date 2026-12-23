import { describe, expect, it } from 'vitest';
import { aLeaderboardPlayer } from '#support/domain/builders.ts';
import { leaderboardPosition } from '#domain/leaderboard/position.ts';

describe('leaderboardPosition', () => {
  it('un joueur absent du classement n’y a pas de position', () => {
    expect(leaderboardPosition([], 'inconnu')).toBeNull();
  });

  it('seul classé : premier sur un, sans voisin, et la moyenne de son palier est sa note', () => {
    const players = [aLeaderboardPlayer({ playerId: 'seul', rating: 84 })];

    expect(leaderboardPosition(players, 'seul')).toEqual({
      rank: 1,
      rankedCount: 1,
      above: null,
      below: null,
      tierAverage: 84,
    });
  });

  it('donne le voisin juste au-dessus et le voisin juste en dessous', () => {
    const players = [
      aLeaderboardPlayer({ playerId: 'dernier', rating: 62 }),
      aLeaderboardPlayer({ playerId: 'troisième', rating: 75 }),
      aLeaderboardPlayer({ playerId: 'premier', rating: 91 }),
      aLeaderboardPlayer({ playerId: 'deuxième', rating: 83 }),
    ];

    const position = (id: string) => {
      const found = leaderboardPosition(players, id);
      return [found?.rank, found?.above, found?.below];
    };

    expect(position('deuxième')).toEqual([2, 'premier', 'troisième']);
    expect(position('premier')).toEqual([1, null, 'deuxième']);
    expect(position('dernier')).toEqual([4, 'troisième', null]);
  });

  it('à note égale, les rangs se suivent comme au classement', () => {
    const players = [
      aLeaderboardPlayer({ playerId: 'b', rating: 80, winrate: 50 }),
      aLeaderboardPlayer({ playerId: 'a', rating: 80, winrate: 60 }),
    ];

    expect(leaderboardPosition(players, 'a')).toMatchObject({ rank: 1, below: 'b' });
    expect(leaderboardPosition(players, 'b')).toMatchObject({ rank: 2, above: 'a' });
  });

  it('sous le minimum de parties, un joueur n’a pas de position et ne compte pour personne', () => {
    const players = [
      aLeaderboardPlayer({ playerId: 'débutant', rating: 89, games: 4 }),
      aLeaderboardPlayer({ playerId: 'habitué', rating: 81, games: 5 }),
    ];

    expect(leaderboardPosition(players, 'débutant')).toBeNull();
    expect(leaderboardPosition(players, 'habitué')).toMatchObject({
      rank: 1,
      rankedCount: 1,
      above: null,
      tierAverage: 81,
    });
  });

  it('la moyenne du palier est arrondie, et ne compte que les joueurs du même palier', () => {
    const players = [
      aLeaderboardPlayer({ playerId: 'élite', rating: 95 }),
      aLeaderboardPlayer({ playerId: 'or-haut', rating: 89 }),
      aLeaderboardPlayer({ playerId: 'or-bas', rating: 80 }),
      aLeaderboardPlayer({ playerId: 'argent', rating: 79 }),
    ];

    // (89 + 80) / 2 = 84,5
    expect(leaderboardPosition(players, 'or-bas')?.tierAverage).toBe(85);
  });
});
