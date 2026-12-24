import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { HomeData } from '#src/features/home/home.ts';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  // React écrit en console toute erreur d'affichage, même attrapée.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Une réponse que la page ne sait pas afficher. */
const BROKEN = { source: { loadHome: () => Promise.resolve({} as HomeData) } };

it('une page qui plante laisse un message, le menu et le pied de page', async () => {
  openSite('/', BROKEN);

  expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu s’afficher');
  expect(screen.getByRole('heading', { level: 1, name: 'Page indisponible' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Recharger la page' })).toBeDefined();
  expect(screen.getByRole('contentinfo')).toBeDefined();
});

it('les autres pages s’ouvrent encore', async () => {
  openSite('/', BROKEN);
  await screen.findByRole('alert');

  const menu = screen.getByRole('navigation', { name: 'Navigation principale' });
  fireEvent.click(within(menu).getByRole('link', { name: 'Classement' }));

  expect(await screen.findByRole('heading', { level: 1, name: 'Classement' })).toBeDefined();
  expect(screen.queryByRole('alert')).toBeNull();
});
