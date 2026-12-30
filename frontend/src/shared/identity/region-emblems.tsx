import { teamKey } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';

export interface RegionEmblem {
  /** Le contour de l'écu. */
  readonly color: string;
  /** Le dessin, dans un cadre de 100 × 112, celui de l'écu. */
  readonly drawing: ReactNode;
}

const PETALS = [0, 72, 144, 216, 288];

/**
 * Les emblèmes des régions que joue une In House, dessinés pour Arrakis et repris de la maquette :
 * ce ne sont pas ceux de Riot (ADR 0079). Une région absente d'ici garde un écu neutre.
 */
const EMBLEMS: ReadonlyMap<string, RegionEmblem> = new Map([
  [
    'demacia',
    {
      color: '#8fb4ff',
      drawing: (
        <>
          <path fill="#16305e" d="M0 0h100v112H0z" />
          <path fill="#8fb4ff" d="M50 34 12 18q2 30 32 40zM50 34l38-16q-2 30-32 40z" />
          <path fill="#f3f7ff" d="M50 10l8 14v44l-8 16-8-16V24z" />
          <path fill="#f7c46a" d="M34 62h32v7H34z" />
        </>
      ),
    },
  ],
  [
    'noxus',
    {
      color: '#ef6b5b',
      drawing: (
        <>
          <path fill="#3a0c12" d="M0 0h100v112H0z" />
          <path
            fill="#ef6b5b"
            d="M46 14h8v76h-8zM42 22Q14 20 12 50q14-12 30-6zM58 22q28-2 30 28-14-12-30-6z"
          />
          <path fill="#ffd3cc" d="M50 6l9 14H41z" />
        </>
      ),
    },
  ],
  [
    'ionia',
    {
      color: '#f3a6d8',
      drawing: (
        <>
          <path fill="#3b1c47" d="M0 0h100v112H0z" />
          {PETALS.map((angle) => (
            <path
              key={angle}
              fill="#f3a6d8"
              transform={`rotate(${String(angle)} 50 48)`}
              d="M50 46Q34 32 50 14q16 18 0 32z"
            />
          ))}
          <circle cx="50" cy="48" r="7" fill="#fff0fa" />
        </>
      ),
    },
  ],
  [
    'zaun',
    {
      color: '#9bd84a',
      drawing: (
        <>
          <path fill="#1b3312" d="M0 0h100v112H0z" />
          <path
            fill="none"
            stroke="#9bd84a"
            strokeWidth="6"
            strokeLinejoin="round"
            d="M41 16h18M44 16v22L26 70q-5 12 8 12h32q13 0 8-12L56 38V16"
          />
          <path fill="#9bd84a" d="M36 60h28l7 13q2 5-5 5H34q-7 0-5-5z" />
          <circle cx="46" cy="50" r="4" fill="#d9ffa6" />
          <circle cx="56" cy="44" r="3" fill="#d9ffa6" />
        </>
      ),
    },
  ],
]);

/** L'emblème de l'équipe d'un soir qui porte le nom de cette région. */
export const regionEmblem = (team: string): RegionEmblem | undefined => EMBLEMS.get(teamKey(team));
