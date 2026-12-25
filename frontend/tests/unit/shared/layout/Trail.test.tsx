import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { Trail } from '#src/shared/layout/Trail.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('le fil d’Ariane', () => {
  it('mène à la page au-dessus et nomme la page courante', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <Trail parent={{ to: '/events', label: 'Événements' }} current="Ligue D1 #2" />
        </I18nProvider>
      </MemoryRouter>,
    );

    const trail = within(screen.getByRole('navigation', { name: 'Fil d’Ariane' }));
    expect(trail.getByRole('link', { name: 'Événements' }).getAttribute('href')).toBe('/events');
    expect(trail.getByText('Ligue D1 #2').getAttribute('aria-current')).toBe('page');
  });

  it('mène aussi à la page encore au-dessus, quand il y en a une', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <Trail
            grandparent={{ to: '/events', label: 'Événements' }}
            parent={{ to: '/event/e-1', label: 'Ligue D1 #2' }}
            current="Fiche de match"
          />
        </I18nProvider>
      </MemoryRouter>,
    );

    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Événements', '/events'],
      ['Ligue D1 #2', '/event/e-1'],
    ]);
  });
});
