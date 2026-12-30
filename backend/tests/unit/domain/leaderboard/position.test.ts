import { describe, expect, it } from 'vitest';
import { aLeaderboardPlayer } from '#support/domain/builders.ts';
import { leaderboardPosition, seasonPosition } from '#domain/leaderboard/position.ts';

describe('leaderboardPosition', () => {
  it('un joueur absent du classement n’y a pas de position', () => {
    expect(leaderboardPosition([], 'inconnu')).toBeNull();
  });

  it('seul classé : premier sur un, sans voisin, et la moyenne de son palier est sa note', () => {
    const players = [aLeaderboardPlayer({ playerId: 'seul', rating: 84 })];

    expect(leaderboardPosition(players, 'seul')).toEqual({
      rank: 1,
      rankedCount: 1,
      aboveId: null,
      belowId: null,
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
      return [found?.rank, found?.aboveId, found?.belowId];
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

    expect(leaderboardPosition(players, 'a')).toMatchObject({ rank: 1, belowId: 'b' });
    expect(leaderboardPosition(players, 'b')).toMatchObject({ rank: 2, aboveId: 'a' });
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
      aboveId: null,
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

  it('un joueur archivé ne compte ni dans les rangs, ni comme voisin, ni dans la moyenne', () => {
    const players = [
      aLeaderboardPlayer({ playerId: 'au-dessus', rating: 88 }),
      aLeaderboardPlayer({ playerId: 'archivé-haut', rating: 86, archived: true }),
      aLeaderboardPlayer({ playerId: 'joueur', rating: 84 }),
      aLeaderboardPlayer({ playerId: 'archivé-bas', rating: 81, archived: true }),
      aLeaderboardPlayer({ playerId: 'en-dessous', rating: 80 }),
    ];

    expect(leaderboardPosition(players, 'joueur')).toEqual({
      rank: 2,
      rankedCount: 3,
      aboveId: 'au-dessus',
      belowId: 'en-dessous',
      tierAverage: 84,
    });
    expect(leaderboardPosition(players, 'archivé-haut')).toBeNull();
  });
});

describe('seasonPosition', () => {
  const players = [
    aLeaderboardPlayer({ playerId: 'archivé', rating: 90, archived: true }),
    aLeaderboardPlayer({ playerId: 'joueur', rating: 80 }),
  ];

  it('dans la saison en cours, laisse de côté les joueurs archivés', () => {
    expect(seasonPosition(players, 'joueur', { isClosed: false })).toMatchObject({
      rank: 1,
      rankedCount: 1,
      aboveId: null,
    });
  });

  it('dans une saison close, les garde : ils y ont joué', () => {
    expect(seasonPosition(players, 'joueur', { isClosed: true })).toMatchObject({
      rank: 2,
      rankedCount: 2,
      aboveId: 'archivé',
    });
  });
});
