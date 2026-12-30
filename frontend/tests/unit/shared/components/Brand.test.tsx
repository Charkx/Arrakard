import { existsSync, readFileSync, statSync } from 'node:fs';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const EMBLEM = '/brand/emblem.svg';
const WORDMARK = '/brand/wordmark.svg';

describe.each([
  ['l’en-tête', 'banner'],
  ['le pied de page', 'contentinfo'],
])('la marque dans %s', (_, area) => {
  it('montre le blason et le nom, et ramène à l’accueil', () => {
    openSite('/players');

    // Le premier « banner » est l'en-tête du site ; les suivants, les titres des pages.
    const [bar = document.body] = screen.getAllByRole(area);
    const link = within(bar).getByRole('link', { name: 'Arrakard, accueil' });

    expect(link.getAttribute('href')).toBe('/');
    expect([...link.querySelectorAll('img')].map((image) => image.getAttribute('src'))).toEqual([
      EMBLEM,
      WORDMARK,
    ]);
  });
});

it('le blason est l’icône de l’onglet', () => {
  const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');

  const icon = page.querySelector('link[rel="icon"]');

  expect(icon?.getAttribute('href')).toBe(EMBLEM);
  expect(icon?.getAttribute('type')).toBe('image/svg+xml');
});

/*
 * Un fichier SVG ne lit pas les jetons du site : ses couleurs y sont recopiées (ADR 0076).
 */
describe.each([
  ['le blason', EMBLEM],
  ['le nom', WORDMARK],
])('le fichier : %s', (_, address) => {
  const file = `public${address}`;

  it('pèse moins de 5 Ko', () => {
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(5 * 1024);
  });

  it('n’a que des couleurs de la charte', () => {
    const styles = readFileSync('src/styles.css', 'utf8');
    const tokens = new Set(
      [...styles.matchAll(/--[\w-]+: (#[0-9a-f]{6});/g)].map(([, color]) => color),
    );

    const colors = [...readFileSync(file, 'utf8').matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)]
      .map(([, color = '']) => color)
      .filter((color) => color !== 'none' && !color.startsWith('url('));

    expect(colors.length).toBeGreaterThan(0);
    expect(colors.filter((color) => !tokens.has(color))).toEqual([]);
  });
});
