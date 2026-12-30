import { CREST_TINT, PAGE_BACKGROUND } from '@arrakis/backend/domain';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardTeam, SUGGESTED_TEAM_COLOR } from '#src/shared/identity/team-colors.ts';
import { aPermanentTeam } from '#support/site-data.ts';

const css = (file: string) =>
  readFileSync(`${import.meta.dirname}/../../../../src/${file}`, 'utf8');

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

describe('l’équipe d’une carte', () => {
  const teams = [aPermanentTeam({ color: '#3fb8c9' })];

  it.each(['PHA', 'Les Phares'])('se retrouve par son tag ou par son nom : %s', (team) => {
    expect(cardTeam(teams, team)).toMatchObject({
      id: 't-1',
      tag: 'PHA',
      name: 'Les Phares',
      color: '#3fb8c9',
    });
  });

  it('inconnue, garde son nom et un écu neutre', () => {
    expect(cardTeam(teams, 'Demacia')).toEqual({
      id: null,
      tag: 'DEM',
      name: 'Demacia',
      color: null,
    });
  });

  it('n’existe pas pour un joueur sans équipe', () => {
    expect(cardTeam(teams, null)).toBeNull();
  });
});
