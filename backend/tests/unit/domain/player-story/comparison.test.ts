import { describe, expect, it } from 'vitest';
import {
  comparePlayers,
  type ComparedPlayer,
  type ComparisonKind,
} from '#domain/player-story/comparison.ts';
import { aGame, games } from '#support/domain/player-story.ts';

const aPlayer = (overrides: Partial<ComparedPlayer> = {}): ComparedPlayer => ({
  rating: { rating: 80, impact: 80, consistency: 80, clutch: 80 },
  games: [aGame()],
  titles: 0,
  ...overrides,
});

/** La ligne d’un chiffre, entre ces deux joueurs. */
const lineOf = (kind: ComparisonKind, a: ComparedPlayer, b: ComparedPlayer) =>
  comparePlayers([a, b]).lines.find((line) => line.kind === kind);

describe('la comparaison de deux joueurs', () => {
  it('donne une ligne par chiffre, dans l’ordre de la page, et dit qui est devant', () => {
    const vigie = {
      rating: { rating: 86, impact: 97, consistency: 74, clutch: 86 },
      games: [aGame({ kills: 6, deaths: 2, assists: 8 })],
      titles: 2,
    };
    const lanterne = {
      rating: { rating: 85, impact: 94, consistency: 76, clutch: 85 },
      games: [
        aGame({ kills: 5, deaths: 4, assists: 9 }),
        aGame({ kills: 4, deaths: 4, assists: 10, result: 'loss' }),
      ],
      titles: 2,
    };

    expect(comparePlayers([vigie, lanterne]).lines).toEqual([
      { kind: 'rating', values: [86, 85], ahead: 0 },
      { kind: 'impact', values: [97, 94], ahead: 0 },
      { kind: 'consistency', values: [74, 76], ahead: 1 },
      { kind: 'clutch', values: [86, 85], ahead: 0 },
      { kind: 'winrate', values: [100, 50], ahead: 0 },
      { kind: 'kda', values: [7, 3.5], ahead: 0 },
      { kind: 'killsPerGame', values: [6, 4.5], ahead: 0 },
      { kind: 'assistsPerGame', values: [8, 9.5], ahead: 1 },
      { kind: 'games', values: [1, 2], ahead: 1 },
      { kind: 'titles', values: [2, 2], ahead: null },
    ]);
  });

  it('compte sur combien de lignes chacun est devant, sans les égalités', () => {
    const vigie = aPlayer({
      rating: { rating: 86, impact: 97, consistency: 74, clutch: 80 },
    });
    const lanterne = aPlayer();

    expect(comparePlayers([vigie, lanterne])).toMatchObject({ linesAhead: [2, 1], ahead: 0 });
    expect(comparePlayers([lanterne, vigie])).toMatchObject({ linesAhead: [1, 2], ahead: 1 });
  });

  it('ne met personne devant à égalité de lignes', () => {
    const vigie = aPlayer({ titles: 1 });
    const lanterne = aPlayer({ games: games(2) });

    expect(comparePlayers([vigie, lanterne])).toMatchObject({ linesAhead: [1, 1], ahead: null });
  });

  it('compare les chiffres tels qu’ils s’affichent : deux 4,8 sont à égalité', () => {
    const vigie = aPlayer({ games: [aGame({ kills: 241, deaths: 50, assists: 0 })] });
    const lanterne = aPlayer({ games: [aGame({ kills: 239, deaths: 50, assists: 0 })] });

    expect(lineOf('kda', vigie, lanterne)).toEqual({
      kind: 'kda',
      values: [4.8, 4.8],
      ahead: null,
    });
  });

  it('arrondit les moyennes par partie au dixième', () => {
    const player = aPlayer({
      games: [
        aGame({ kills: 1, assists: 2 }),
        aGame({ kills: 0, assists: 0 }),
        aGame({ kills: 0, assists: 0 }),
      ],
    });

    expect(lineOf('killsPerGame', player, player)?.values).toEqual([0.3, 0.3]);
    expect(lineOf('assistsPerGame', player, player)?.values).toEqual([0.7, 0.7]);
  });

  it('ne met personne devant sur la note si l’un des deux n’en a pas', () => {
    const { lines, linesAhead } = comparePlayers([aPlayer({ rating: null }), aPlayer()]);

    expect(lines.slice(0, 4)).toEqual([
      { kind: 'rating', values: [null, 80], ahead: null },
      { kind: 'impact', values: [null, 80], ahead: null },
      { kind: 'consistency', values: [null, 80], ahead: null },
      { kind: 'clutch', values: [null, 80], ahead: null },
    ]);
    expect(linesAhead).toEqual([0, 0]);
  });

  it('ne donne ni winrate ni moyenne à un joueur sans partie, mais compte ses titres', () => {
    const visitor = aPlayer({ rating: null, games: [], titles: 1 });

    expect(comparePlayers([visitor, aPlayer()]).lines.slice(4)).toEqual([
      { kind: 'winrate', values: [null, 100], ahead: null },
      { kind: 'kda', values: [null, 2], ahead: null },
      { kind: 'killsPerGame', values: [null, 1], ahead: null },
      { kind: 'assistsPerGame', values: [null, 1], ahead: null },
      { kind: 'games', values: [0, 1], ahead: 1 },
      { kind: 'titles', values: [1, 0], ahead: 0 },
    ]);
  });
});
