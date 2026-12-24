import { describe, expect, it } from 'vitest';
import { crestTagOf } from '#src/shared/identity/crest-tag.ts';

describe('crestTagOf', () => {
  it.each([
    ['un tag court reste entier', 'PHA', 'PHA'],
    ['même à deux ou quatre caractères', 'ARKS', 'ARKS'],
    ['un nom donne ses trois premières lettres', 'Demacia', 'DEM'],
    ['accents compris', 'Écume', 'ÉCU'],
    ['sans espace ni ponctuation', 'L’Île', 'LÎL'],
    ['un nom court en minuscules n’est pas un tag', 'Zaun', 'ZAU'],
    ['un nom avec un chiffre n’est pas un tag', 'ARK2', 'ARK'],
    ['un nom en majuscules trop long non plus', 'TARGON', 'TAR'],
  ])('%s', (_case, team, tag) => {
    expect(crestTagOf(team)).toBe(tag);
  });
});
