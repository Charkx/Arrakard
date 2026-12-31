import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { Jumps } from '#src/shared/layout/Jumps.tsx';

const PARTS = [
  { id: 'rating', label: 'Note' },
  { id: 'trophies', label: 'Trophées' },
  { id: 'history', label: 'Historique' },
];

/** Où commence chaque section, page non défilée. */
const TOPS: Readonly<Record<string, number>> = { rating: 600, trophies: 1400, history: 2200 };

let measured = 0;

// jsdom ne met rien en page : on lui donne la place de chaque section et la hauteur de la barre.
beforeEach(() => {
  measured = 0;
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(46);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(3000);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    measured += 1;
    return new DOMRect(0, (TOPS[this.id] ?? 0) - window.scrollY, 390, 700);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.scrollY = 0;
});

const show = (parts = PARTS) =>
  render(
    <I18nProvider>
      <Jumps parts={parts} />
      {parts.map(({ id }) => (
        <section key={id} id={id} aria-label={id} />
      ))}
    </I18nProvider>,
  );
const scrollTo = (y: number) => {
  window.scrollY = y;
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
};
const current = () =>
  [...document.querySelectorAll('[aria-current="true"]')].map((button) => button.textContent);

describe('la barre des sections d’une page', () => {
  it('ne paraît pas pour moins de trois sections', () => {
    show(PARTS.slice(0, 2));

    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('mène à une section, et lui donne le focus', () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Trophées' }));

    const part = screen.getByRole('region', { name: 'trophies' });
    expect(scrolled.mock.contexts).toEqual([part]);
    expect(document.activeElement).toBe(part);
  });

  it('met en avant la section qu’on lit, aucune avant la première', () => {
    show();
    const read = [0, 500, 1300, 0].map((y) => {
      scrollTo(y);
      return current();
    });

    expect(read).toEqual([[], ['Note'], ['Trophées'], []]);
  });

  it('met en avant la dernière en bas de la page, même trop courte pour monter sous la barre', () => {
    show();

    scrollTo(3000 - window.innerHeight);

    expect(current()).toEqual(['Historique']);
  });

  it('amène le bouton de la section qu’on lit au milieu de la barre', () => {
    show();
    const bar = screen.getByRole('navigation', { name: 'Dans cette page' });
    vi.spyOn(bar, 'clientWidth', 'get').mockReturnValue(300);
    const button = screen.getByRole('button', { name: 'Trophées' });
    vi.spyOn(button, 'offsetLeft', 'get').mockReturnValue(400);
    vi.spyOn(button, 'offsetWidth', 'get').mockReturnValue(100);

    scrollTo(1300);

    expect(bar.scrollLeft).toBe(300);
  });

  it('ne mesure aucune section tant qu’elle est cachée', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(0);
    show();

    scrollTo(1300);

    expect(measured).toBe(0);
  });

  it('se remet à jour quand la page change de hauteur sans défiler', () => {
    const resized: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class extends ResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          super(callback);
          resized.push(() => {
            callback([], this);
          });
        }
      },
    );
    show();
    window.scrollY = 500;

    act(() => {
      for (const resize of resized) resize();
    });

    expect(current()).toEqual(['Note']);
  });

  it('n’écoute plus le défilement une fois la page quittée', () => {
    const removed = vi.spyOn(window, 'removeEventListener');

    show().unmount();

    expect(removed).toHaveBeenCalledWith('scroll', expect.any(Function));
  });
});
