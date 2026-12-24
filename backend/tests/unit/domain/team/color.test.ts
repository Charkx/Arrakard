import { describe, expect, it } from 'vitest';
import { isTeamColor, teamColorContrast } from '#domain/index.ts';

describe('la couleur d’une équipe', () => {
  it.each(['#3fb8c9', '#ef9f27', '#ffffff'])('accepte %s, lisible sur son écu', (color) => {
    expect(isTeamColor(color)).toBe(true);
  });

  it.each(['3fb8c9', '#3fb', 'red', '#3fb8cz', '#3fb8c9ff', ''])(
    'refuse « %s », qui n’est pas une couleur #rrggbb',
    (color) => {
      expect(isTeamColor(color)).toBe(false);
    },
  );

  it.each(['#000000', '#1a1634', '#0000ff'])('refuse %s, trop sombre pour se lire', (color) => {
    expect(isTeamColor(color)).toBe(false);
  });

  it('se lit aussi en majuscules', () => {
    expect(isTeamColor('#3FB8C9')).toBe(true);
  });

  it('une couleur plus claire contraste davantage avec son écu', () => {
    expect(teamColorContrast('#ffffff')).toBeGreaterThan(teamColorContrast('#808080'));
  });
});
