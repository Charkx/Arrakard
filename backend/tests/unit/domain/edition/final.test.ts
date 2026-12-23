import { describe, expect, it } from 'vitest';
import { editionWinner, finalConflict } from '#domain/edition/final.ts';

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
