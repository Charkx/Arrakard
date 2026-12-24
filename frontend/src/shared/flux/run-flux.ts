import { seededRandom } from '../random.ts';
import {
  advance,
  elapsedSteps,
  forEachLink,
  FRAMES_MEASURED,
  isChoppy,
  isTooSlow,
  particleCount,
  placeDots,
  sowParticles,
  type Area,
  type FluxIntensity,
} from './particles.ts';

export interface FluxControls {
  readonly setIntensity: (intensity: FluxIntensity) => void;
  /** Arrête tout : la boucle, les écouteurs et l'observateur. */
  readonly stop: () => void;
}

/** Au-delà de deux points par pixel, l'œil ne voit plus la différence. */
const MAX_PIXEL_RATIO = 2;
const LINK_OPACITY = 0.2;
const LINK_WIDTH = 0.6;

/** Fait vivre le fond Flux dans ce canvas. Sans canvas disponible, il n'y a pas de fond. */
export function runFlux(canvas: HTMLCanvasElement): FluxControls {
  const pen = canvas.getContext('2d');
  if (!pen) return { setIntensity: () => undefined, stop: () => undefined };

  // Les couleurs viennent de la charte, par le style du canvas (flux.css).
  const style = getComputedStyle(canvas);
  const dotColor = style.color;
  const linkColor = style.getPropertyValue('--flux-link');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let drawTimes: number[] = [];
  let frameSteps: number[] = [];
  let intensity: FluxIntensity = 'dimmed';
  let isSlow = false;
  let area: Area = { width: 0, height: 0 };
  // Une graine fixe : la première image est toujours la même, les captures aussi.
  let particles = sowParticles(seededRandom('flux'));
  let previous = 0;
  let frame = 0;

  const draw = () => {
    const dots = placeDots(particles, particleCount(area, intensity, isSlow), area);
    pen.clearRect(0, 0, area.width, area.height);

    pen.strokeStyle = linkColor;
    pen.lineWidth = LINK_WIDTH;
    forEachLink(dots, (from, to, strength) => {
      pen.globalAlpha = strength * LINK_OPACITY;
      pen.beginPath();
      pen.moveTo(from.x, from.y);
      pen.lineTo(to.x, to.y);
      pen.stroke();
    });

    // Un seul tracé pour tous les points, opaque : deux points superposés ne sont
    // pas plus clairs qu'un seul. Le contraste du texte est calculé là-dessus.
    pen.globalAlpha = 1;
    pen.fillStyle = dotColor;
    pen.beginPath();
    for (const { x, y, radius } of dots) {
      pen.moveTo(x + radius, y);
      pen.arc(x, y, radius, 0, 2 * Math.PI);
    }
    pen.fill();
  };

  const animate = (now: number) => {
    frame = requestAnimationFrame(animate);
    const startedAt = performance.now();
    const steps = elapsedSteps(previous, now);
    if (area.width > 0 && area.height > 0) {
      particles = advance(particles, steps, area);
    }
    previous = now;
    draw();

    // Une fois trop lent, on le reste : seul un appareil assez rapide se remesure.
    if (!isSlow && drawTimes.length < FRAMES_MEASURED) {
      drawTimes.push(performance.now() - startedAt);
      frameSteps.push(steps);
      isSlow = isTooSlow(drawTimes) || isChoppy(frameSteps);
    }
  };

  /** Relance ou arrête la boucle, selon l'onglet et le réglage de mouvement. */
  const update = () => {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    if (reducedMotion.matches) draw();
    else frame = requestAnimationFrame(animate);
  };

  const observer = new ResizeObserver(() => {
    area = { width: canvas.clientWidth, height: canvas.clientHeight };
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = area.width * ratio;
    canvas.height = area.height * ratio;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Changer la taille d'un canvas l'efface : on redessine avant l'affichage.
    draw();
  });

  // Deux images d'attente : la première affiche la page, le fond vient après.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      observer.observe(canvas);
      reducedMotion.addEventListener('change', update);
      document.addEventListener('visibilitychange', update);
      update();
    });
  });

  return {
    setIntensity: (next) => {
      intensity = next;
      // Le nombre de particules change : le filet se décide à nouveau.
      drawTimes = [];
      frameSteps = [];
      draw();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reducedMotion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    },
  };
}
