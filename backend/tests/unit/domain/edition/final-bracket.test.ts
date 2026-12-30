import { describe, expect, it } from 'vitest';
import { finalBracket } from '#domain/edition/final-bracket.ts';
import type { Round } from '#domain/series/series.ts';

const series = (round: Round | null) => ({ round, score: { teams: ['PHA', 'MAR'] as const } });
const entry = (team: string, permanent?: { tag: string; name: string }) => ({ team, permanent });

const league = [entry('MAR'), entry('PHA'), entry('VNT')];

const bracketOf = (rounds: readonly (Round | null)[], table = league) =>
  finalBracket(rounds.map(series), table)?.map((cells) =>
    cells.map((cell) =>
      cell.kind === 'series' ? cell.row.round : cell.seeds.map(({ team }) => team),
    ),
  );

describe('finalBracket', () => {
  it('range les tours en trois colonnes, le winner au-dessus du loser', () => {
    expect(
      bracketOf(['loserRound', 'winnerSemifinal', 'loserFinal', 'winnerFinal', 'grandFinal']),
    ).toEqual([['winnerSemifinal', 'loserRound'], ['winnerFinal', 'loserFinal'], ['grandFinal']]);
  });

  it('montre qui est entré d’office en finale winner, dans l’ordre de la ligue', () => {
    expect(bracketOf(['winnerFinal', 'grandFinal'])).toEqual([
      [['MAR', 'PHA']],
      ['winnerFinal'],
      ['grandFinal'],
    ]);
  });

  it('reconnaît une équipe permanente à son tag comme à son nom', () => {
    const table = [
      entry('Les Phares', { tag: 'PHA', name: 'Les Phares' }),
      entry('MAR', { tag: 'MAR', name: 'Marées' }),
    ];

    expect(bracketOf(['winnerFinal'], table)?.[0]).toEqual([['Les Phares', 'MAR']]);
  });

  it('n’invente personne sans classement de ligue, ni après une demi-finale', () => {
    expect(bracketOf(['winnerFinal', 'grandFinal'], [])).toEqual([['winnerFinal'], ['grandFinal']]);
    expect(bracketOf(['winnerSemifinal', 'winnerFinal'])).toEqual([
      ['winnerSemifinal'],
      ['winnerFinal'],
    ]);
  });

  it('n’existe pas pour une seule finale, ni sans phase finale', () => {
    expect(bracketOf(['grandFinal'])).toBeUndefined();
    expect(bracketOf([null])).toBeUndefined();
  });
});
