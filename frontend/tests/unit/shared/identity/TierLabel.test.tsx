import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { TierLabel } from '#src/shared/identity/TierLabel.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('le palier', () => {
  it.each([
    ['elite', 'Élite'],
    ['gold', 'Or'],
    ['silver', 'Argent'],
    ['bronze', 'Bronze'],
  ] as const)('%s s’écrit « %s » en toutes lettres', (tier, written) => {
    render(
      <I18nProvider>
        <TierLabel tier={tier} />
      </I18nProvider>,
    );

    expect(screen.getByText(written)).toBeDefined();
  });

  it('prend la couleur de son palier', () => {
    render(
      <I18nProvider>
        <TierLabel tier="gold" />
      </I18nProvider>,
    );

    expect(screen.getByText('Or').className).toContain('ak-tier--gold');
  });
});
