import { describe, expect, it } from 'vitest';
import { championImageId, championName } from '#src/shared/champions.ts';

describe('championImageId', () => {
  it.each([
    ['Ornn', 'Ornn'],
    ["Kai'Sa", 'Kaisa'],
    ['Lee Sin', 'LeeSin'],
    ['Wukong', 'MonkeyKing'],
    ['Dr. Mundo', 'DrMundo'],
    ['Twisted Fate', 'TwistedFate'],
    ['ahri', 'Ahri'],
    ['Maître Yi', 'MasterYi'],
    // Un ancien nom hors de la liste s'affiche quand même, comme avant.
    ['Bel Inconnu', 'BelInconnu'],
  ])('%s → %s', (name, id) => {
    expect(championImageId(name)).toBe(id);
  });
});

describe('championName', () => {
  it.each([
    ['KSante', "K'Sante"],
    ['Kaisa', "Kai'Sa"],
    ['Jarvan', 'Jarvan IV'],
    ['MonkeyKing', 'Wukong'],
    ['Zaheen', 'Zaahen'],
    ["K'Sante", "K'Sante"],
    ['Ahri', 'Ahri'],
    ['lee sin', 'Lee Sin'],
    ['Garenn', 'Garenn'],
  ])('écrit %s comme le jeu : %s', (typed, name) => {
    expect(championName(typed)).toBe(name);
  });
});
