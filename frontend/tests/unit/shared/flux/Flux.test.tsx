import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Flux } from '#src/shared/flux/Flux.tsx';

/** Un navigateur simulé : l'horloge des images, la taille du fond, les réglages, le dessin. */
function aBrowser() {
  let now = 0;
  let nextId = 1;
  let drawMs = 0;
  let lateEvery = 0;
  let passed = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const observers = new Set<() => void>();
  const motionListeners = new Set<() => void>();
  const size = { width: 390, height: 844 };
  const motion = { matches: false };
  const page = { hidden: false };
  /** Les points de la dernière image. */
  const drawn = { dots: [] as [number, number][] };

  const pen = {
    setTransform: vi.fn(),
    clearRect: () => {
      drawn.dots = [];
      now += drawMs;
    },
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    arc: (x: number, y: number) => drawn.dots.push([x, y]),
  };
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(pen as unknown as CanvasRenderingContext2D & GPUCanvasContext);

  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockImplementation(() => size.width);
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockImplementation(
    () => size.height,
  );
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => page.hidden);
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    get matches() {
      return motion.matches;
    },
    addEventListener: (_: string, listener: () => void) => motionListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => motionListeners.delete(listener),
  } as unknown as MediaQueryList);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(nextId, callback);
    return nextId++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly notify: () => void;
      constructor(callback: () => void) {
        this.notify = callback;
      }
      observe() {
        observers.add(this.notify);
        this.notify();
      }
      disconnect() {
        observers.delete(this.notify);
      }
    },
  );

  return {
    drawn,
    getContext,
    pending: () => frames.size,
    watchers: () => observers.size + motionListeners.size,
    /** L'affichage saute une image sur `n`, sans que le tracé soit long. */
    skipsOneFrameIn(n: number) {
      lateEvery = n;
    },
    /** Laisse passer des images, à 60 par seconde. */
    frames(count: number) {
      for (let i = 0; i < count; i += 1) {
        passed += 1;
        now += (lateEvery > 0 && passed % lateEvery === 0 ? 2 : 1) * (1000 / 60);
        const due = [...frames.values()];
        frames.clear();
        due.forEach((callback) => {
          callback(now);
        });
      }
    },
    wait(ms: number) {
      now += ms;
    },
    drawingTakes(ms: number) {
      drawMs = ms;
    },
    resize(width: number, height: number) {
      Object.assign(size, { width, height });
      observers.forEach((notify) => {
        notify();
      });
    },
    hide(hidden: boolean) {
      page.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
    reduceMotion(matches: boolean) {
      motion.matches = matches;
      motionListeners.forEach((listener) => {
        listener();
      });
    },
  };
}

let browser: ReturnType<typeof aBrowser>;

beforeEach(() => {
  browser = aBrowser();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Ouvre le fond et le laisse démarrer. */
function openFlux(intensity: 'full' | 'dimmed' = 'full') {
  const view = render(<Flux intensity={intensity} />);
  browser.frames(3);
  return view;
}

/** Le plus grand déplacement d'une particule entre deux images. */
function biggestMove(before: [number, number][], after: [number, number][]) {
  return Math.max(
    ...before.map(([x, y], index) => {
      const [toX, toY] = after[index] ?? [Infinity, Infinity];
      return Math.hypot(toX - x, toY - y);
    }),
  );
}

describe('le fond Flux', () => {
  it('est ignoré des lecteurs d’écran', () => {
    const { container } = openFlux();

    expect(container.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('ne dessine rien avant le premier affichage de la page', () => {
    render(<Flux intensity="full" />);
    browser.frames(1);
    expect(browser.drawn.dots).toHaveLength(0);

    browser.frames(2);

    expect(browser.drawn.dots.length).toBeGreaterThan(0);
  });

  it('montre 78 particules sur un téléphone, 39 quand il est atténué', () => {
    const { rerender } = openFlux('full');
    expect(browser.drawn.dots).toHaveLength(78);

    rerender(<Flux intensity="dimmed" />);

    expect(browser.drawn.dots).toHaveLength(39);
  });

  it('bouge d’une image à l’autre', () => {
    openFlux();
    const before = browser.drawn.dots;

    browser.frames(1);

    expect(biggestMove(before, browser.drawn.dots)).toBeGreaterThan(0);
  });

  it('se redessine aussitôt quand la fenêtre change de taille, sans semer à nouveau', () => {
    openFlux();
    const before = browser.drawn.dots;

    browser.resize(844, 390);

    expect(browser.drawn.dots).toHaveLength(78);
    browser.resize(390, 844);
    expect(biggestMove(before, browser.drawn.dots)).toBeCloseTo(0);
  });

  it('retrouve la même image après une fenêtre minuscule ou sans surface', () => {
    browser.reduceMotion(true);
    openFlux();
    const before = browser.drawn.dots;

    browser.resize(1, 1);
    browser.resize(0, 0);
    browser.resize(390, 844);

    expect(browser.drawn.dots).toEqual(before);
  });

  it('s’arrête quand l’onglet est caché et reprend sans bond', () => {
    openFlux();
    const before = browser.drawn.dots;

    browser.hide(true);
    expect(browser.pending()).toBe(0);
    browser.wait(60_000);
    browser.hide(false);
    browser.frames(1);

    const move = biggestMove(before, browser.drawn.dots);
    expect(move).toBeGreaterThan(0);
    expect(move).toBeLessThan(3);
  });

  it('se fige sur une image quand l’écran demande moins de mouvement, et suit le réglage', () => {
    browser.reduceMotion(true);
    openFlux();
    expect(browser.drawn.dots).toHaveLength(78);
    expect(browser.pending()).toBe(0);

    browser.reduceMotion(false);
    browser.frames(2);
    expect(browser.pending()).toBe(1);

    browser.reduceMotion(true);
    expect(browser.pending()).toBe(0);
    expect(browser.drawn.dots).toHaveLength(78);
  });

  it('dessine la même image fixe à chaque ouverture', () => {
    browser.reduceMotion(true);
    openFlux();
    const first = browser.drawn.dots;
    cleanup();

    openFlux();

    expect(browser.drawn.dots).toEqual(first);
  });

  it('perd la moitié de ses particules si les 60 premières images sont trop lentes', () => {
    browser.drawingTakes(9);
    openFlux();

    browser.frames(57);
    expect(browser.drawn.dots).toHaveLength(78);
    browser.frames(5);

    expect(browser.drawn.dots).toHaveLength(39);
    browser.frames(120);
    expect(browser.drawn.dots).toHaveLength(39);
  });

  it('perd la moitié de ses particules si l’affichage saute des images, même avec un tracé court', () => {
    browser.skipsOneFrameIn(5);
    openFlux();

    browser.frames(62);

    expect(browser.drawn.dots).toHaveLength(39);
  });

  it('pardonne quelques images en retard, comme au chargement de la page', () => {
    browser.skipsOneFrameIn(20);
    openFlux();

    browser.frames(62);

    expect(browser.drawn.dots).toHaveLength(78);
  });

  it('se remesure en passant au plein : une visite commencée en atténué garde le filet', () => {
    browser.drawingTakes(5);
    const { rerender } = openFlux('dimmed');
    browser.frames(120);

    browser.drawingTakes(9);
    rerender(<Flux intensity="full" />);
    expect(browser.drawn.dots).toHaveLength(78);
    browser.frames(62);

    expect(browser.drawn.dots).toHaveLength(39);
  });

  it('reste allégé une fois jugé trop lent, quelle que soit l’intensité', () => {
    browser.drawingTakes(9);
    const { rerender } = openFlux('full');
    browser.frames(62);

    browser.drawingTakes(1);
    rerender(<Flux intensity="dimmed" />);
    browser.frames(62);
    rerender(<Flux intensity="full" />);
    browser.frames(62);

    expect(browser.drawn.dots).toHaveLength(39);
  });

  it('garde toutes ses particules sur un appareil assez rapide', () => {
    browser.drawingTakes(7);
    openFlux();

    browser.frames(120);

    expect(browser.drawn.dots).toHaveLength(78);
  });

  it('ne laisse rien tourner une fois démonté, en StrictMode aussi', () => {
    const { unmount } = render(
      <StrictMode>
        <Flux intensity="full" />
      </StrictMode>,
    );
    browser.frames(3);
    expect(browser.pending()).toBe(1);

    unmount();

    expect(browser.pending()).toBe(0);
    expect(browser.watchers()).toBe(0);
    act(() => {
      browser.hide(false);
    });
    expect(browser.pending()).toBe(0);
  });

  it('ne démarre pas s’il est démonté avant le premier affichage', () => {
    const { unmount } = render(<Flux intensity="full" />);

    unmount();

    expect(browser.pending()).toBe(0);
  });

  it('se passe du canvas quand le navigateur n’en a pas', () => {
    browser.getContext.mockReturnValue(null);

    expect(() => {
      openFlux().unmount();
    }).not.toThrow();
    expect(browser.pending()).toBe(0);
  });
});
