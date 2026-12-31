import { gameScore } from '../edition/highlights.ts';
import { inPlayingOrder, type StoryGame } from './story.ts';

/** Ce que la page raconte : une saison, ou toute la carrière. */
export interface StoryScope<G extends StoryGame = StoryGame, T = unknown> {
  readonly games: readonly G[];
  /** Tous ses matchs : son tout premier peut être d'une autre saison. */
  readonly allGames: readonly StoryGame[];
  /** Ses titres gagnés dans cette saison ou cette carrière, du plus récent au premier. */
  readonly titles: readonly T[];
}

/** Combien de moments la page montre. */
const SHOWN_MOMENTS = 4;

/**
 * En dessous, il y a trop peu de matchs pour en réserver un à ses débuts. Ce choix d'affichage ne
 * dépend pas du minimum du classement (`LEADERBOARD_MIN_GAMES`), même s'il vaut cinq lui aussi.
 */
const FEW_GAMES = 5;

/** À partir de combien de champions joués la page le dit. */
const MANY_CHAMPIONS = 3;

/** Un moment fort (glossaire). */
export type Moment<G extends StoryGame = StoryGame, T = unknown> =
  | { readonly kind: 'lastTitle'; readonly title: T }
  | { readonly kind: 'firstGame' | RecordKind; readonly game: G }
  | { readonly kind: 'manyChampions'; readonly champions: number };

type RecordKind = 'bestGame' | 'mostKills' | 'mostAssists' | 'longestGame';

/** Les moments forts d'un joueur, dans l'ordre de la page. Leurs règles sont dans l'ADR 0081. */
export function moments<G extends StoryGame, T>({
  games,
  allGames,
  titles,
}: StoryScope<G, T>): Moment<G, T>[] {
  const inOrder = inPlayingOrder(games);
  const [first] = inPlayingOrder(allGames);
  const debut = games.filter(({ matchId }) => matchId === first?.matchId);
  const shown = new Set(games.length < FEW_GAMES ? [] : debut.map(({ matchId }) => matchId));
  /** À égalité, le premier match garde le record ; un record nul n'en est pas un. */
  const record = (kind: RecordKind, valueOf: (game: G) => number): Moment<G, T>[] => {
    const best = Math.max(0, ...inOrder.map(valueOf));
    const game = inOrder.find((g) => best > 0 && valueOf(g) === best && !shown.has(g.matchId));
    if (game === undefined) return [];
    shown.add(game.matchId);
    return [{ kind, game }];
  };
  const champions = new Set(games.map((game) => game.champion)).size;
  return [
    ...titles.slice(0, 1).map((title) => ({ kind: 'lastTitle' as const, title })),
    ...debut.map((game) => ({ kind: 'firstGame' as const, game })),
    ...record('bestGame', gameScore),
    ...record('mostKills', (game) => game.kills),
    ...record('mostAssists', (game) => game.assists),
    ...(champions < MANY_CHAMPIONS ? [] : [{ kind: 'manyChampions' as const, champions }]),
    ...record('longestGame', (game) => game.durationSeconds),
  ].slice(0, SHOWN_MOMENTS);
}
