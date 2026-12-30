import { describe, expect, it } from 'vitest';
import { findPlayers, mostAffected } from '#src/features/patch-notes/patch-notes.ts';
import { aShift } from '#support/site-data.ts';

const names = (shifts: readonly { readonly nickname: string }[]) =>
  shifts.map(({ nickname }) => nickname);

const STILL = aShift({ nickname: 'Vigie', ratingBefore: 99, ratingAfter: 99 });
const NEW = aShift({ nickname: 'Écume', ratingBefore: null, ratingAfter: 62 });
const UP = aShift({ nickname: 'Misaine', ratingBefore: 70, ratingAfter: 74 });

describe('les joueurs les plus touchés par une note de patch', () => {
  it('ne garde que cinq joueurs parmi les plus touchés', () => {
    const shifts = [9, 8, 7, 6, 5, 4].map((drop) =>
      aShift({ nickname: `Baisse de ${String(drop)}`, ratingBefore: 90, ratingAfter: 90 - drop }),
    );

    expect(names(mostAffected(shifts))).toEqual([
      'Baisse de 9',
      'Baisse de 8',
      'Baisse de 7',
      'Baisse de 6',
      'Baisse de 5',
    ]);
  });

  it('ne compte pas une note inchangée parmi les plus touchées', () => {
    expect(names(mostAffected([STILL, UP]))).toEqual(['Misaine']);
  });
});

describe('chercher un joueur dans l’avant/après', () => {
  it('le trouve sans ses accents ni ses majuscules, même si sa note n’a pas changé', () => {
    expect(names(findPlayers([UP, NEW, STILL], 'ECU'))).toEqual(['Écume']);
    expect(names(findPlayers([UP, NEW, STILL], 'vig'))).toEqual(['Vigie']);
  });

  it('se cherche comme dans la recherche rapide : « jean luc » trouve « Jean-Luc »', () => {
    expect(names(findPlayers([aShift({ nickname: 'Jean-Luc' })], 'jean luc'))).toEqual([
      'Jean-Luc',
    ]);
  });
});
