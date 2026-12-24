import { describe, expect, it } from 'vitest';
import { finalScore, type ScoredMatch } from '#src/shared/final-score.ts';

const aGame = (matchNumber: number, winnerTeam: string, isFinal = true): ScoredMatch => ({
  matchNumber,
  winnerTeam,
  isFinal,
  teamA: 'Demacia',
  teamB: 'Targon',
});

describe('finalScore', () => {
  it('compte les manches de la finale seulement, vainqueur d’abord', () => {
    const score = finalScore([
      aGame(1, 'Targon', false),
      aGame(2, 'Targon'),
      aGame(3, 'Demacia'),
      aGame(4, 'Targon'),
    ]);

    expect(score).toEqual({ winner: 'Targon', loser: 'Demacia', wins: 2, losses: 1 });
  });

  it('est null quand le vainqueur n’a pas plus de manches : il en manque une', () => {
    expect(finalScore([aGame(1, 'Demacia'), aGame(2, 'Targon')])).toBeNull();
  });

  it('est null sans finale', () => {
    expect(finalScore([aGame(1, 'Demacia', false)])).toBeNull();
  });

  it('est null quand les manches n’opposent pas les mêmes équipes', () => {
    expect(finalScore([aGame(1, 'Demacia'), { ...aGame(2, 'Zaun'), teamB: 'Zaun' }])).toBeNull();
  });
});
