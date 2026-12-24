import { describe, expect, it } from 'vitest';
import {
  advance,
  elapsedSteps,
  forEachLink,
  isChoppy,
  isTooSlow,
  particleCount,
  placeDots,
  sowParticles,
  type Dot,
  type Particle,
} from '#src/shared/flux/particles.ts';

const PHONE = { width: 390, height: 844 };
const COMPUTER = { width: 1440, height: 900 };

/** Une particule au milieu de l'écran : sa place est une fraction de la surface. */
function aParticle(particle: Partial<Particle> = {}): Particle {
  return { x: 0.5, y: 0.5, vx: 0, vy: 0, radius: 1, ...particle };
}

/** Un « hasard » qui rend toujours la même valeur. */
const always = (value: number) => () => value;

describe('le nombre de particules', () => {
  it('suit la surface de l’écran : 78 sur un téléphone', () => {
    expect(particleCount(PHONE, 'full', false)).toBe(78);
  });

  it('ne dépasse pas 150 sur un grand écran', () => {
    expect(particleCount(COMPUTER, 'full', false)).toBe(150);
  });

  it.each([
    ['un téléphone', PHONE, 39],
    ['un ordinateur', COMPUTER, 75],
  ])('est réduit de moitié sur %s quand le fond est atténué', (_, area, expected) => {
    expect(particleCount(area, 'dimmed', false)).toBe(expected);
  });

  it('est encore réduit de moitié sur un appareil trop lent', () => {
    expect(particleCount(COMPUTER, 'full', true)).toBe(75);
    expect(particleCount(COMPUTER, 'dimmed', true)).toBe(38);
  });

  it('est nul quand le fond n’a pas de surface', () => {
    expect(particleCount({ width: 0, height: 844 }, 'full', false)).toBe(0);
  });
});

describe('le filet des appareils lents', () => {
  it('ne se prononce pas avant 60 images', () => {
    expect(isTooSlow(Array<number>(59).fill(20))).toBe(false);
  });

  it('se déclenche au-delà de 8 ms par image en moyenne', () => {
    expect(isTooSlow([...Array<number>(59).fill(8), 9])).toBe(true);
  });

  it('ne se déclenche pas à 8 ms tout juste, ni pour une seule image lente', () => {
    expect(isTooSlow(Array<number>(60).fill(8))).toBe(false);
    expect(isTooSlow([...Array<number>(59).fill(2), 200])).toBe(false);
  });

  it('se déclenche aussi quand plus d’une image sur dix arrive en retard', () => {
    const images = (late: number) => [
      ...Array<number>(60 - late).fill(1),
      ...Array<number>(late).fill(2),
    ];

    expect(isChoppy(images(7))).toBe(true);
    expect(isChoppy(images(6))).toBe(false);
    expect(isChoppy(images(7).slice(1))).toBe(false);
  });
});

describe('le temps écoulé entre deux images', () => {
  it('vaut un pas à 60 images par seconde, un demi-pas à 120', () => {
    expect(elapsedSteps(1000, 1000 + 1000 / 60)).toBeCloseTo(1);
    expect(elapsedSteps(1000, 1000 + 1000 / 120)).toBeCloseTo(0.5);
  });

  it('ne fait pas de bond après une longue pause : six pas au plus', () => {
    expect(elapsedSteps(1000, 601_000)).toBe(6);
  });
});

describe('le déplacement', () => {
  const AREA = { width: 100, height: 200 };

  it('avance chaque particule selon sa vitesse en pixels et le temps écoulé', () => {
    const [moved] = advance([aParticle({ x: 0.5, y: 0.5, vx: 1, vy: -2 })], 10, AREA);

    expect(moved?.x).toBeCloseTo(0.6);
    expect(moved?.y).toBeCloseTo(0.4);
  });

  it('fait rentrer par le bord opposé une particule qui sort', () => {
    const [moved] = advance([aParticle({ x: 0.75, y: 0.25, vx: 50, vy: -100 })], 1, AREA);

    expect([moved?.x, moved?.y]).toEqual([0.25, 0.75]);
  });
});

describe('les particules semées', () => {
  it('sont 150, partout dans l’écran, lentes et petites', () => {
    const particles = sowParticles(always(0.5));

    expect(particles).toHaveLength(150);
    expect(particles[0]).toEqual({ x: 0.5, y: 0.5, vx: 0, vy: 0, radius: 1.5 });
  });
});

describe('les points à dessiner', () => {
  const particles = [aParticle({ x: 0.25 }), aParticle({ x: 0.5 }), aParticle({ x: 0.75 })];

  it('suivent la surface : une particule garde sa place dans l’écran', () => {
    expect(placeDots(particles, 1, { width: 100, height: 200 })).toEqual([
      { x: 25, y: 100, radius: 1 },
    ]);
    expect(placeDots(particles, 1, { width: 200, height: 100 })).toEqual([
      { x: 50, y: 50, radius: 1 },
    ]);
  });

  it('sont toujours les premières particules, quel que soit leur nombre', () => {
    const area = { width: 100, height: 100 };

    expect(placeDots(particles, 2, area)).toEqual(placeDots(particles, 3, area).slice(0, 2));
  });
});

describe('les liens', () => {
  const aDot = (x: number): Dot => ({ x, y: 50, radius: 1 });

  function linksOf(dots: readonly Dot[]) {
    const links: [number, number, number][] = [];
    forEachLink(dots, (from, to, strength) => {
      links.push([from.x, to.x, strength]);
    });
    return links;
  }

  it('relient une seule fois deux points proches, plus fort quand elles se touchent presque', () => {
    expect(linksOf([aDot(0), aDot(11)])).toEqual([[0, 11, 0.9]]);
    expect(linksOf([aDot(0), aDot(55)])).toEqual([[0, 55, 0.5]]);
  });

  it('ne relient pas deux points éloignés de 110 px ou plus', () => {
    expect(linksOf([aDot(0), aDot(110)])).toEqual([]);
  });
});
