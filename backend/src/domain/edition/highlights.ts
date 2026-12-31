import { computeTotals, type ResultLine } from '../stats/stats.ts';

/** Les sortes d'exploits (glossaire), dans l'ordre où une page les choisit. */
export type HighlightKind =
  'bestGame' | 'mostKills' | 'mostAssists' | 'longestGame' | 'deathless' | 'mostGold';

/** Ce qu'un exploit lit d'une performance ; l'or manque tant que la base ne le donne pas. */
type HighlightLine = ResultLine & { readonly gold?: number | undefined };

/** Un match publié, avec ses performances. */
export interface HighlightGame<P extends HighlightLine = HighlightLine> {
  readonly matchNumber: number;
  readonly durationSeconds: number;
  readonly performances: readonly P[];
}

/** Un exploit (glossaire) : un record de ces matchs, et le match où il a eu lieu. */
export interface Highlight<G, P> {
  readonly kind: HighlightKind;
  readonly game: G;
  /** Null pour le match le plus long : il est à ses dix joueurs. */
  readonly performance: P | null;
}

/** Combien d'exploits une page montre. */
const SHOWN_HIGHLIGHTS = 4;

/**
 * Les exploits d'une édition ou d'une équipe, quatre au plus, chacun dans un match différent. Un
 * record déjà montré par son match est passé : on ne présente pas le second comme le premier. À
 * égalité, le premier match garde le record : dans une édition, par son numéro ; pour plusieurs,
 * `compareGames` dit lequel (`comparePlayingOrder`).
 */
export function highlights<P extends HighlightLine, G extends HighlightGame<P>>(
  games: readonly (G & HighlightGame<P>)[],
  compareGames: (a: G, b: G) => number = (a, b) => a.matchNumber - b.matchNumber,
): Highlight<G, P>[] {
  const inOrder = games.toSorted(compareGames);
  const lines = inOrder.flatMap((game) =>
    game.performances.map((performance) => ({ game, performance })),
  );
  const recordOf = (score: (performance: P) => number) =>
    best(lines, ({ performance }) => score(performance));
  const longest = best(inOrder, (game) => game.durationSeconds);
  const candidates: readonly (readonly [
    HighlightKind,
    readonly { readonly game: G; readonly performance: P | null }[],
  ])[] = [
    ['bestGame', recordOf(gameScore)],
    ['mostKills', recordOf((p) => p.kills)],
    ['mostAssists', recordOf((p) => p.assists)],
    ['longestGame', longest.map((game) => ({ game, performance: null }))],
    // Gagner sans mourir n'est pas un record : la meilleure de ces parties suffit.
    ['deathless', recordOf((p) => (p.deaths === 0 && p.result === 'win' ? gameScore(p) : 0))],
    ['mostGold', recordOf((p) => p.gold ?? 0)],
  ];

  const shown: Highlight<G, P>[] = [];
  for (const [kind, holders] of candidates) {
    const free = holders.find(({ game }) => shown.every((other) => other.game !== game));
    if (free && shown.length < SHOWN_HIGHLIGHTS) shown.push({ kind, ...free });
  }
  return shown;
}

/** Une belle partie : son KDA, qui compte moitié moins dans une défaite. */
export const gameScore = (performance: ResultLine): number =>
  computeTotals([performance]).kda * (performance.result === 'win' ? 1 : 0.5);

/** Tous ceux qui ont le meilleur score ; personne si ce score est nul. */
function best<T>(items: readonly T[], scoreOf: (item: T) => number): readonly T[] {
  const record = Math.max(0, ...items.map(scoreOf));
  return record === 0 ? [] : items.filter((item) => scoreOf(item) === record);
}
