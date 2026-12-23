import { describe, expect, it } from 'vitest';
import { editionWinner, finalConflict, matchupScore, type Matchup } from '#domain/edition/final.ts';

describe('finalConflict', () => {
  it('ne trouve rien à redire sans finale, ni à une finale en un match', () => {
    expect(finalConflict([])).toBeNull();
    expect(finalConflict([['Noxus', 'Ionia']])).toBeNull();
  });

  it('accepte des manches entre les deux mêmes équipes, côtés inversés et casse comprises', () => {
    expect(
      finalConflict([
        ['Noxus', 'Ionia'],
        ['ionia', ' NOXUS '],
      ]),
    ).toBeNull();
  });

  it('rend les deux premières affiches qui n’opposent pas les mêmes équipes', () => {
    expect(
      finalConflict([
        ['Noxus', 'Ionia'],
        ['Ionia', 'Noxus'],
        ['Noxus', 'Demacia'],
      ]),
    ).toEqual([
      ['Noxus', 'Ionia'],
      ['Noxus', 'Demacia'],
    ]);
  });
});

describe('editionWinner', () => {
  it('rend l’équipe qui gagne la dernière manche de la finale, quel que soit l’ordre', () => {
    const matches = [
      { matchNumber: 10, winnerTeam: 'Targon', isFinal: true },
      { matchNumber: 9, winnerTeam: 'Noxus', isFinal: true },
      { matchNumber: 11, winnerTeam: 'Zaun' },
    ];

    expect(editionWinner(matches)).toBe('Targon');
  });

  it('ne rend personne sans finale', () => {
    expect(editionWinner([{ matchNumber: 1, winnerTeam: 'Noxus' }])).toBeNull();
  });
});

describe('matchupScore', () => {
  const aGame = (matchNumber: number, teams: Matchup, winnerTeam: string) => ({
    matchNumber,
    teams,
    winnerTeam,
  });

  it('vaut 1–0 pour un match simple, dans l’ordre de ses côtés', () => {
    expect(matchupScore([aGame(1, ['Piltover', 'Demacia'], 'Demacia')])).toEqual({
      teams: ['Piltover', 'Demacia'],
      wins: [0, 1],
      winner: 1,
    });
  });

  it('compte les manches de chaque équipe, même si les côtés s’inversent ou que la casse change', () => {
    const games = [
      aGame(7, ['Demacia', 'Targon'], 'Demacia'),
      aGame(8, ['TARGON', 'demacia '], 'TARGON'),
      aGame(9, ['Targon', 'Demacia'], 'Demacia'),
    ];

    expect(matchupScore(games)).toEqual({
      teams: ['Demacia', 'Targon'],
      wins: [2, 1],
      winner: 0,
    });
  });

  it('donne gagnante l’équipe de la dernière manche, comme `editionWinner`, quel que soit l’ordre', () => {
    const games = [
      aGame(8, ['Demacia', 'Targon'], 'Targon'),
      aGame(7, ['Targon', 'Demacia'], 'Demacia'),
    ];

    expect(matchupScore(games)).toEqual({
      teams: ['Targon', 'Demacia'],
      wins: [1, 1],
      winner: 0,
    });
  });

  it('n’existe pas sans manche, ni entre des équipes qui changent', () => {
    expect(matchupScore([])).toBeNull();
    expect(
      matchupScore([
        aGame(1, ['Demacia', 'Targon'], 'Demacia'),
        aGame(2, ['Demacia', 'Zaun'], 'Demacia'),
      ]),
    ).toBeNull();
  });
});
