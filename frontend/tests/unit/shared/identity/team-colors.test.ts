import { CREST_TINT, PAGE_BACKGROUND } from '@arrakis/backend/domain';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SUGGESTED_TEAM_COLOR, teamColorOf } from '#src/shared/identity/team-colors.ts';

const css = (file: string) =>
  readFileSync(`${import.meta.dirname}/../../../../src/${file}`, 'utf8');

const TEAMS = [
  { id: 't-1', tag: 'PHA', name: 'Les Phares', color: '#3fb8c9', divisions: [], archived: false },
  { id: 't-1', tag: 'REC', name: 'Récifs', color: '#e58fb0', divisions: [], archived: false },
];

describe('la couleur d’une équipe nommée dans un match', () => {
  it.each(['PHA', 'pha', 'Les Phares'])('se trouve par « %s »', (team) => {
    expect(teamColorOf(TEAMS, team)).toBe('#3fb8c9');
  });

  it('n’est pas celle d’une équipe archivée du même nom', () => {
    const archived = {
      id: 't-1',
      tag: 'OLD',
      name: 'Vent du Sud',
      color: '#e58fb0',
      divisions: [],
      archived: true,
    };
    const current = {
      id: 't-1',
      tag: 'VNT',
      name: 'Vent du Sud',
      color: null,
      divisions: [],
      archived: false,
    };

    expect(teamColorOf([archived, current], 'Vent du Sud')).toBeUndefined();
    expect(teamColorOf([archived, current], 'OLD')).toBe('#e58fb0');
  });

  it('manque pour une équipe sans couleur', () => {
    expect(teamColorOf(TEAMS, 'VNT')).toBeUndefined();
  });
});

describe('la couleur proposée', () => {
  it('est le violet de la charte', () => {
    expect(css('styles.css')).toContain(`--brand-violet-text: ${SUGGESTED_TEAM_COLOR};`);
  });
});

// Le serveur juge le contraste avec ces deux valeurs : la feuille de style doit dire pareil.
describe('le fond de l’écu que juge le domaine', () => {
  it('est celui de la feuille de style', () => {
    expect(css('styles.css')).toContain(`--surface-page: ${PAGE_BACKGROUND};`);
    expect(css('shared/identity/identity.css')).toContain(
      `var(--crest-team) ${String(CREST_TINT * 100)}%, var(--surface-page)`,
    );
  });
});
