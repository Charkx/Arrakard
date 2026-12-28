import { describe, expect, it } from 'vitest';
import { checkChampions, formatChampions, type PlayedChampion } from '#src/champions.ts';

const played = (champion: string, overrides: Partial<PlayedChampion> = {}): PlayedChampion => ({
  champion,
  edition: 'IH #10',
  matchNumber: 1,
  role: 'TOP',
  side: 'A',
  ...overrides,
});

describe('checkChampions', () => {
  it('ne trouve rien à redire aux noms officiels', () => {
    expect(checkChampions([played('Ornn'), played("K'Sante")])).toEqual({
      total: 2,
      respelled: [],
      unknown: [],
    });
  });

  it('liste les champions reconnus, mais écrits autrement que leur nom officiel', () => {
    expect(checkChampions([played('KSante'), played('jarvan'), played('Ahri')])).toEqual({
      total: 3,
      respelled: [
        { champion: 'KSante', places: [played('KSante')] },
        { champion: 'jarvan', places: [played('jarvan')] },
      ],
      unknown: [],
    });
  });

  it('liste chaque champion refusé et ses places, le plus fréquent d’abord', () => {
    const jungle = { matchNumber: 2, role: 'JGL', side: 'B' } as const;

    const { unknown } = checkChampions([
      played('Arhi'),
      played('Garenn'),
      played('Garenn', jungle),
    ]);

    expect(unknown).toEqual([
      { champion: 'Garenn', places: [played('Garenn'), played('Garenn', jungle)] },
      { champion: 'Arhi', places: [played('Arhi')] },
    ]);
  });
});

describe('formatChampions', () => {
  it('dit combien de fois et où, sans rien d’autre', () => {
    const check = checkChampions([
      played('Ornn'),
      played('KSante'),
      played('Garenn'),
      played('Garenn', { matchNumber: 2, role: 'JGL', side: 'B' }),
    ]);

    expect(formatChampions(check)).toBe(
      [
        '4 champion(s) lus.',
        '',
        '2 refusé(s) par la règle :',
        '',
        '« Garenn » : 2 fois',
        '  - IH #10, match 1, TOP, côté A',
        '  - IH #10, match 2, JGL, côté B',
        '',
        '1 reconnu(s), mais écrits autrement que leur nom officiel :',
        '',
        '« KSante » : 1 fois',
        '  - IH #10, match 1, TOP, côté A',
      ].join('\n'),
    );
  });

  it('dit quand tout est en ordre', () => {
    expect(formatChampions(checkChampions([played('Ornn')]))).toBe(
      [
        '1 champion(s) lus.',
        '',
        'Aucun champion refusé par la règle.',
        '',
        'Tous les autres portent leur nom officiel.',
      ].join('\n'),
    );
  });
});
