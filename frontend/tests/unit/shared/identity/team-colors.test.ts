import { CREST_TINT, PAGE_BACKGROUND } from '@arrakis/backend/domain';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colorOf } from '#src/shared/identity/team-colors.ts';

const TEAMS = [
  { tag: 'PHA', name: 'Les Phares', color: '#3fb8c9' },
  { tag: 'REC', name: 'Récifs', color: '#e58fb0' },
];

describe('la couleur d’une équipe nommée dans un match', () => {
  it.each(['PHA', 'pha', 'Les Phares'])('se trouve par « %s »', (team) => {
    expect(colorOf(TEAMS, team)).toBe('#3fb8c9');
  });

  it('manque pour une équipe sans couleur', () => {
    expect(colorOf(TEAMS, 'VNT')).toBeUndefined();
  });
});

// Le serveur juge le contraste avec ces deux valeurs : la feuille de style doit dire pareil.
describe('le fond de l’écu que juge le domaine', () => {
  const css = (file: string) =>
    readFileSync(`${import.meta.dirname}/../../../../src/${file}`, 'utf8');

  it('est celui de la feuille de style', () => {
    expect(css('styles.css')).toContain(`--surface-page: ${PAGE_BACKGROUND};`);
    expect(css('shared/identity/identity.css')).toContain(
      `var(--crest-team) ${String(CREST_TINT * 100)}%, var(--surface-page)`,
    );
  });
});
