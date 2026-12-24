import type { BannerPattern } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { seededRandom } from '../random.ts';

/** Le cadre du dessin, dans ses propres unités : la page l'agrandit ou le rogne. */
export const WIDTH = 600;
export const HEIGHT = 160;

// Les couleurs du dessin sont des jetons de la charte (ADR 0041).
const NIGHT = 'var(--surface)';
const LAVENDER = 'var(--accent)';
const VIOLET = 'var(--brand-violet)';
const TEAL = 'var(--brand-teal)';
const CORAL = 'var(--brand-coral)';
const WHITE = 'var(--ink)';

/** Rend `count` formes, chacune avec son rang. */
const times = (count: number, shape: (index: number) => ReactNode): ReactNode[] =>
  Array.from({ length: count }, (_, index) => shape(index));

/** Un tirage entre deux bornes. */
const between = (random: () => number, min: number, max: number) => min + random() * (max - min);

/** Une courbe ondulée, remplie jusqu'au bas du cadre. */
function hill(top: number, height: number, stretch: number, shift: number): string {
  const crest = Array.from({ length: WIDTH / 20 + 1 }, (_, index) => {
    const x = index * 20;
    return `L${x} ${(top + height * Math.sin(x / stretch + shift)).toFixed(1)}`;
  });
  return `M0 ${HEIGHT} ${crest.join(' ')} L${WIDTH} ${HEIGHT}Z`;
}

/** Quatre dunes sous un astre pâle. */
const dunes = () => (
  <>
    <circle cx={470} cy={56} r={26} fill={LAVENDER} fillOpacity={0.8} />
    {times(4, (i) => (
      <path
        key={i}
        d={hill(70 + i * 24, 14, 70 + i * 20, i * 2.1)}
        fill={LAVENDER}
        fillOpacity={0.12 + i * 0.12}
      />
    ))}
  </>
);

/** Cinq vagues, violettes et vertes en alternance. */
const waves = () =>
  times(5, (i) => (
    <path
      key={i}
      d={hill(50 + i * 22, 10 + i * 2, 40 + i * 9, i * 1.3)}
      fill={i % 2 === 0 ? VIOLET : TEAL}
      fillOpacity={0.1 + i * 0.08}
    />
  ));

/** Des traits obliques poussés par le vent, quelques-uns corail. */
const storm = (random: () => number) =>
  times(46, (i) => {
    const x = between(random, -50, 650);
    const y = between(random, 0, HEIGHT);
    const length = between(random, 40, 160);
    return (
      <line
        key={i}
        x1={x}
        y1={y}
        x2={x + length}
        y2={y - length * 0.35}
        stroke={random() < 0.3 ? CORAL : LAVENDER}
        strokeOpacity={between(random, 0.15, 0.65)}
        strokeWidth={between(random, 1, 3)}
        strokeLinecap="round"
      />
    );
  });

/** Un croissant corail et un vol d'oiseaux de nuit. */
const moon = (random: () => number) => (
  <>
    <circle cx={430} cy={70} r={44} fill={CORAL} fillOpacity={0.8} />
    {/* Un disque couleur du fond creuse le croissant : pas de masque, donc pas d'identifiant. */}
    <circle cx={452} cy={58} r={40} fill={NIGHT} />
    {times(9, (i) => {
      const x = between(random, 60, 360);
      const y = between(random, 30, 120);
      const wing = between(random, 6, 14);
      const flap = `q${wing} ${-wing} ${wing * 2} 0`;
      return (
        <path
          key={i}
          d={`M${x} ${y} ${flap} ${flap}`}
          fill="none"
          stroke={VIOLET}
          strokeOpacity={0.7}
          strokeWidth={2}
        />
      );
    })}
  </>
);

/** Une étoile dans la neige. */
const snow = (random: () => number) => (
  <>
    <path
      d="M300 34 l6 18 19 0 -15 11 6 18 -16 -11 -16 11 6 -18 -15 -11 19 0z"
      fill={LAVENDER}
      fillOpacity={0.9}
    />
    {times(70, (i) => (
      <circle
        key={i}
        cx={between(random, 0, WIDTH)}
        cy={between(random, 0, HEIGHT)}
        r={between(random, 1, 3.5)}
        fill={random() < 0.5 ? TEAL : WHITE}
        fillOpacity={between(random, 0.25, 0.85)}
      />
    ))}
  </>
);

/** Des immeubles de toutes tailles, quelques fenêtres allumées. */
function city(random: () => number): ReactNode[] {
  const buildings: ReactNode[] = [];
  let left = 0;
  while (left < WIDTH) {
    const x = left;
    const width = between(random, 24, 70);
    const height = between(random, 30, 130);
    const top = HEIGHT - height;
    buildings.push(
      <g key={x}>
        <rect
          x={x}
          y={top}
          width={width - 4}
          height={height}
          fill={VIOLET}
          fillOpacity={between(random, 0.15, 0.5)}
        />
        {times(4, (i) =>
          random() < 0.6 ? (
            <rect
              key={i}
              x={between(random, x + 6, x + width - 12)}
              y={between(random, top + 8, HEIGHT - 12)}
              width={4}
              height={4}
              fill={LAVENDER}
            />
          ) : null,
        )}
      </g>,
    );
    left += width;
  }
  return buildings;
}

/** Une nappe d'hexagones, qui s'efface en s'éloignant de son foyer. */
const hexagons = () =>
  times(6, (row) =>
    times(22, (column) => {
      const x = column * 30 + (row % 2) * 15;
      const y = row * 26 + 8;
      const glow = Math.max(0, 1 - Math.hypot(x - 420, y - 70) / 330);
      const corners = Array.from({ length: 6 }, (_, k) => {
        const angle = (Math.PI / 3) * k + Math.PI / 6;
        return `${(x + 12 * Math.cos(angle)).toFixed(1)},${(y + 12 * Math.sin(angle)).toFixed(1)}`;
      });
      return (
        <polygon
          key={`${row}-${column}`}
          points={corners.join(' ')}
          fill={VIOLET}
          fillOpacity={glow * 0.55}
        />
      );
    }),
  );

/** Des pics de glace qui montent du bas. */
const ice = (random: () => number) =>
  times(22, (i) => {
    const x = between(random, 0, WIDTH);
    const height = between(random, 30, 120);
    return (
      <polygon
        key={i}
        points={`${x},${HEIGHT} ${x + 14},${HEIGHT - height} ${x + 28},${HEIGHT}`}
        fill={TEAL}
        fillOpacity={between(random, 0.12, 0.47)}
      />
    );
  });

/** Un dessin par motif : un motif ajouté au domaine sans dessin ne compile pas. */
const DRAWINGS: Readonly<Record<BannerPattern, (random: () => number) => ReactNode>> = {
  dunes,
  waves,
  storm,
  moon,
  snow,
  city,
  hexagons,
  ice,
};

/** Le dessin d'un motif. Sa graine est le motif : même motif, même dessin. */
export const drawingOf = (pattern: BannerPattern): ReactNode =>
  DRAWINGS[pattern](seededRandom(pattern));
