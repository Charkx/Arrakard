import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageTitle } from '#support/page-states.ts';
import { goBack, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('la page introuvable', () => {
  it('donne son nom à l’onglet', () => {
    openSite('/une-page-de-la-v1');

    expect(document.title).toBe('Page introuvable · Arrakard');
  });

  it('mène au Hub, et Retour y revient', () => {
    openSite('/une-page-de-la-v1');

    fireEvent.click(screen.getByRole('link', { name: '← Retour au Hub' }));
    expect(screen.getByTestId('address').textContent).toBe('/');

    goBack();
    expect(pageTitle()).toBe('Page introuvable');
  });
});
