import { BANNER_PATTERNS, type BannerPattern } from '@arrakis/backend/domain';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EditionBanner } from '#src/shared/banner/EditionBanner.tsx';

afterEach(cleanup);

/** Le dessin d'un motif, tel qu'il arrive dans la page. */
const drawingOf = (pattern: BannerPattern) =>
  render(<EditionBanner pattern={pattern} />).container.querySelector('svg')?.innerHTML;

describe('la bannière d’une édition', () => {
  it('a un dessin différent pour chacun des huit motifs', () => {
    const drawings = BANNER_PATTERNS.map(drawingOf);

    expect(new Set(drawings).size).toBe(8);
  });

  it.each(BANNER_PATTERNS)('redessine le motif « %s » à l’identique à chaque visite', (pattern) => {
    expect(drawingOf(pattern)).toBe(drawingOf(pattern));
  });

  it.each(BANNER_PATTERNS)(
    'dessine le motif « %s » sans image, sans identifiant et aux seules couleurs de la charte',
    (pattern) => {
      const { container } = render(<EditionBanner pattern={pattern} />);

      const colors = [...container.querySelectorAll('[fill], [stroke]')].flatMap((shape) =>
        ['fill', 'stroke'].flatMap((name) => shape.getAttribute(name) ?? []),
      );
      expect(colors.length).toBeGreaterThan(0);
      expect(colors.filter((color) => !/^(none|var\(--[a-z-]+\))$/.test(color))).toEqual([]);
      expect(container.querySelector('img, image, [href], [id]')).toBeNull();
    },
  );

  it('est ignorée par un lecteur d’écran', () => {
    const { container } = render(<EditionBanner pattern="dunes" />);

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('laisse, en vignette, la place d’une date qui reste lisible par tous', () => {
    render(
      <EditionBanner pattern="dunes" size="thumbnail">
        <b>21</b> nov.
      </EditionBanner>,
    );

    const date = screen.getByText('nov.', { exact: false });
    expect(date.textContent).toBe('21 nov.');
    expect(date.closest('[aria-hidden]')).toBeNull();
  });
});
