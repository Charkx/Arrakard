import { describe, expect, it } from 'vitest';
import { bestKdas } from '#domain/edition/best-kdas.ts';

const played = (playerId: string, kills: number, deaths: number, assists: number) => ({
  playerId,
  result: 'win' as const,
  kills,
  deaths,
  assists,
});

describe('bestKdas', () => {
  it('additionne les parties d’un joueur, et range du meilleur KDA au moins bon', () => {
    const best = bestKdas(
      [
        played('vi', 2, 2, 2),
        played('ahri', 9, 3, 0),
        played('vi', 8, 1, 3),
        played('zed', 1, 5, 0),
      ],
      2,
    );

    expect(best.map(({ playerId, kda, games }) => [playerId, kda, games])).toEqual([
      ['vi', 5, 2],
      ['ahri', 3, 1],
    ]);
  });

  it('compare les KDA avant tout arrondi', () => {
    // 17 / 11 = 1,545… et 31 / 20 = 1,55 : égaux au centième.
    const best = bestKdas(
      [played('vi', 10, 6, 5), played('vi', 1, 5, 1), played('ahri', 20, 20, 11)],
      2,
    );

    expect(best.map(({ playerId }) => playerId)).toEqual(['ahri', 'vi']);
  });

  it('à KDA égal, place devant celui qui a le plus joué, puis par identifiant', () => {
    const best = bestKdas(
      [
        played('zed', 2, 1, 0),
        played('ahri', 2, 1, 0),
        played('vi', 2, 1, 0),
        played('vi', 2, 1, 0),
      ],
      4,
    );

    expect(best.map(({ playerId }) => playerId)).toEqual(['vi', 'ahri', 'zed']);
  });
});
