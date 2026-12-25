import { CREST_TINT, PAGE_BACKGROUND } from '@arrakis/backend/domain';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SUGGESTED_TEAM_COLOR } from '#src/shared/identity/team-colors.ts';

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
