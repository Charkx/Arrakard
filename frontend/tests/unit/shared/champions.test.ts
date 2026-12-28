import { describe, expect, it } from 'vitest';
import { championImageId } from '#src/shared/champions.ts';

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
