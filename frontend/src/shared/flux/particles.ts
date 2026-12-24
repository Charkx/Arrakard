/**
 * Les calculs du fond Flux : combien de particules, où elles vont, lesquelles se
 * relient. Rien ici ne touche à la page. Seuils mesurés par le spike #79.
 */

/** Plein sur l'accueil, atténué sur les autres pages. */
export type FluxIntensity = 'full' | 'dimmed';

export interface Area {
  readonly width: number;
  readonly height: number;
}

export interface Particle {
  /** Sa place dans l'écran, de 0 à 1 : elle ne dépend pas de la taille de la fenêtre. */
  readonly x: number;
  readonly y: number;
  /** Le déplacement par pas, en pixels. */
  readonly vx: number;
  readonly vy: number;
  readonly radius: number;
}

/** Une particule placée sur la surface, en pixels. */
export type Dot = Pick<Particle, 'x' | 'y' | 'radius'>;

const MAX_PARTICLES = 150;
const AREA_PER_PARTICLE = 4200;

/** Le nombre de particules. `isSlow` : l'appareil a déclenché le filet (`isTooSlow`). */
export function particleCount(area: Area, intensity: FluxIntensity, isSlow: boolean): number {
  const full = Math.min(MAX_PARTICLES, (area.width * area.height) / AREA_PER_PARTICLE);
  return Math.round(full / (intensity === 'dimmed' ? 2 : 1) / (isSlow ? 2 : 1));
}

/** Le filet se décide sur les premières images de chaque intensité. */
export const FRAMES_MEASURED = 60;
const MAX_AVERAGE_MS = 8;

/** Le filet : les 60 premières images ont-elles pris plus de 8 ms chacune, en moyenne ? */
export function isTooSlow(drawTimes: readonly number[]): boolean {
  if (drawTimes.length < FRAMES_MEASURED) return false;
  const total = drawTimes.reduce((sum, time) => sum + time, 0);
  return total / drawTimes.length > MAX_AVERAGE_MS;
}

const LATE_STEPS = 1.5;
const MAX_LATE_SHARE = 0.1;

/**
 * Le second signal du filet : plus d'une image sur dix arrive-t-elle en retard ?
 * Le tracé peut être court et l'affichage saccadé : le navigateur peint après nous.
 * `steps` : le temps entre deux images (`elapsedSteps`).
 */
export function isChoppy(steps: readonly number[]): boolean {
  if (steps.length < FRAMES_MEASURED) return false;
  return steps.filter((step) => step > LATE_STEPS).length / steps.length > MAX_LATE_SHARE;
}

const STEP_MS = 1000 / 60;
const MAX_STEPS = 6;

/**
 * Le temps entre deux images, en pas d'un soixantième de seconde : la vitesse est
 * la même sur un écran à 120 images par seconde. Plafonné : au retour d'un onglet
 * caché, les particules reprennent où elles étaient, sans bond.
 */
export function elapsedSteps(previous: number, now: number): number {
  return Math.min((now - previous) / STEP_MS, MAX_STEPS);
}

/** Sème toutes les particules, une fois pour toutes : on n'en montre que le nombre voulu. */
export function sowParticles(random: () => number): Particle[] {
  return Array.from({ length: MAX_PARTICLES }, () => ({
    x: random(),
    y: random(),
    vx: (random() - 0.5) * 0.5,
    vy: (random() - 0.5) * 0.5,
    radius: random() * 2.2 + 0.4,
  }));
}

/** Déplace les particules ; celle qui sort rentre par le bord opposé. */
export function advance(particles: readonly Particle[], steps: number, area: Area): Particle[] {
  return particles.map((particle) => ({
    ...particle,
    x: (particle.x + (particle.vx * steps) / area.width + 1) % 1,
    y: (particle.y + (particle.vy * steps) / area.height + 1) % 1,
  }));
}

/** Les `count` premières particules, placées sur la surface. */
export function placeDots(particles: readonly Particle[], count: number, area: Area): Dot[] {
  return particles
    .slice(0, count)
    .map(({ x, y, radius }) => ({ x: x * area.width, y: y * area.height, radius }));
}

const LINK_DISTANCE = 110;

/** Appelle `link` pour chaque paire proche, avec sa force : 1 s'ils se touchent, 0 à 110 px. */
export function forEachLink(
  dots: readonly Dot[],
  link: (from: Dot, to: Dot, strength: number) => void,
): void {
  dots.forEach((from, index) => {
    for (const to of dots.slice(index + 1)) {
      const distance = Math.hypot(from.x - to.x, from.y - to.y);
      if (distance < LINK_DISTANCE) link(from, to, 1 - distance / LINK_DISTANCE);
    }
  });
}
