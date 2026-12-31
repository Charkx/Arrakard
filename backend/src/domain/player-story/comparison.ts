import type { RatingResult } from '../rating/rating.ts';
import { computeTotals, exactKda, type ResultLine } from '../stats/stats.ts';

/** Un joueur à comparer (ADR 0085). */
export interface ComparedPlayer {
  /** Sa note et ses sous-notes, dans la dernière saison où il en a une ; null s'il n'en a jamais eu. */
  readonly rating: Pick<RatingResult, 'rating' | 'impact' | 'consistency' | 'clutch'> | null;
  /** Toutes ses parties publiées, hors saison comprises. */
  readonly games: readonly ResultLine[];
  /** Combien de titres gagnés dans sa carrière (`playerTitles`) ; null si on ne peut pas le savoir. */
  readonly titles: number | null;
}

/** Les chiffres comparés, dans l'ordre de la page. */
const KINDS = [
  'rating',
  'impact',
  'consistency',
  'clutch',
  'winrate',
  'kda',
  'killsPerGame',
  'assistsPerGame',
  'games',
  'titles',
] as const;

export type ComparisonKind = (typeof KINDS)[number];

/** L'indice du joueur qui est devant ; null si personne ne l'est. */
export type Ahead = 0 | 1 | null;

/** Une ligne de comparaison (glossaire). */
export interface ComparisonLine {
  readonly kind: ComparisonKind;
  /** Arrondies comme la page les montre ; null pour un chiffre que le joueur n'a pas. */
  readonly values: readonly [number | null, number | null];
  readonly ahead: Ahead;
}

/** La comparaison de deux joueurs (glossaire). */
export interface PlayerComparison {
  readonly lines: readonly ComparisonLine[];
  /** Sur combien de lignes chacun est devant. */
  readonly linesAhead: readonly [number, number];
  /** Celui qui est devant sur le plus de lignes. */
  readonly ahead: Ahead;
}

/** Compare deux joueurs, chiffre par chiffre. Les règles sont dans l'ADR 0085. */
export function comparePlayers([first, second]: readonly [
  ComparedPlayer,
  ComparedPlayer,
]): PlayerComparison {
  const a = figuresOf(first);
  const b = figuresOf(second);
  const lines = KINDS.map((kind): ComparisonLine => ({
    kind,
    values: [a[kind], b[kind]],
    ahead: aheadOf(a[kind], b[kind]),
  }));
  const countAhead = (player: 0 | 1) => lines.filter(({ ahead }) => ahead === player).length;
  const linesAhead = [countAhead(0), countAhead(1)] as const;
  return { lines, linesAhead, ahead: aheadOf(...linesAhead) };
}

/** Personne n'est devant à égalité, ni quand un des deux chiffres manque. */
function aheadOf(a: number | null, b: number | null): Ahead {
  if (a === null || b === null || a === b) return null;
  return a > b ? 0 : 1;
}

function figuresOf({
  rating,
  games,
  titles,
}: ComparedPlayer): Record<ComparisonKind, number | null> {
  const totals = computeTotals(games);
  /** Sans partie, un winrate ou une moyenne n'existe pas : ce n'est pas zéro. */
  const ifPlayed = (value: number) => (totals.games === 0 ? null : value);
  return {
    rating: rating?.rating ?? null,
    impact: rating?.impact ?? null,
    consistency: rating?.consistency ?? null,
    clutch: rating?.clutch ?? null,
    winrate: ifPlayed(totals.winrate),
    kda: ifPlayed(toTenth(exactKda(totals))),
    killsPerGame: ifPlayed(toTenth(totals.kills / totals.games)),
    assistsPerGame: ifPlayed(toTenth(totals.assists / totals.games)),
    games: totals.games,
    titles,
  };
}

const toTenth = (value: number): number => Math.round(value * 10) / 10;
