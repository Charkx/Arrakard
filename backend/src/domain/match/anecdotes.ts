import { compareNames } from '../identity/names.ts';
import { LEADERBOARD_MIN_GAMES } from '../leaderboard/leaderboard.ts';
import type { Role } from '../performance.ts';
import { compareStrings } from '../projection/played.ts';
import { averageRating } from '../team/record.ts';
import type { SheetCard, SheetStarter } from './commentator-sheet.ts';

type Named = Pick<SheetStarter, 'playerId' | 'nickname'>;
type RatedPlayer = Named & Pick<SheetCard, 'rating'>;

/** Un duel dont les deux joueurs ont une note. */
export interface RatedDuel {
  readonly role: Role;
  readonly sides: readonly [RatedPlayer, RatedPlayer];
}

/** Une anecdote (glossaire) : des valeurs, dont le site fait une phrase dans sa langue. */
export type Anecdote =
  | (Named & { readonly kind: 'eventMvps'; readonly titles: number })
  | (Named & { readonly kind: 'rise'; readonly points: number })
  | (RatedDuel & { readonly kind: 'closestDuel' })
  | (Named & { readonly kind: 'kda'; readonly kda: number })
  | { readonly kind: 'averageRatings'; readonly ratings: readonly [number, number] };

export interface AnecdoteFacts {
  /** Les titulaires de chaque équipe, avec ou sans poste. */
  readonly starters: readonly [readonly SheetStarter[], readonly SheetStarter[]];
  readonly closestDuel: RatedDuel | null;
}

const MAX_ANECDOTES = 2;

/**
 * Les règles, de la plus rare à la plus courante : le duel et les moyennes s'appliquent
 * presque toujours, ils passeraient sinon devant tout le reste.
 */
const RULES: readonly ((facts: AnecdoteFacts) => Anecdote | null)[] = [
  mostEventMvps,
  biggestRise,
  ({ closestDuel }) => closestDuel && { kind: 'closestDuel', ...closestDuel },
  bestKda,
  averageRatings,
];

/** Les deux premières règles qui s'appliquent ; moins si les chiffres manquent. */
export const anecdotes = (facts: AnecdoteFacts): Anecdote[] =>
  RULES.flatMap((rule) => rule(facts) ?? []).slice(0, MAX_ANECDOTES);

function mostEventMvps({ starters }: AnecdoteFacts): Anecdote | null {
  const best = leader(starters.flat(), ({ eventMvps }) => eventMvps);
  return best && { kind: 'eventMvps', ...best.player, titles: best.value };
}

/** La plus forte évolution (glossaire) à la dernière édition ; un nouveau n'en a pas. */
function biggestRise({ starters }: AnecdoteFacts): Anecdote | null {
  const best = leader(
    starters.flat(),
    whenEnoughGames(({ rating, previousRating = rating }) => rating - previousRating),
  );
  return best && { kind: 'rise', ...best.player, points: best.value };
}

function bestKda({ starters }: AnecdoteFacts): Anecdote | null {
  const best = leader(
    starters.flat(),
    whenEnoughGames(({ kda }) => kda),
  );
  return best && { kind: 'kda', ...best.player, kda: best.value };
}

function averageRatings({ starters }: AnecdoteFacts): Anecdote | null {
  const [a, b] = starters;
  const ratings = [averageOf(a), averageOf(b)] as const;
  return ratings[0] === null || ratings[1] === null
    ? null
    : { kind: 'averageRatings', ratings: [ratings[0], ratings[1]] };
}

const averageOf = (starters: readonly SheetStarter[]): number | null =>
  averageRating(starters.flatMap(({ card }) => card?.rating ?? []));

/** Une mesure qui demande le minimum de parties du classement, comme les records de la saison. */
const whenEnoughGames =
  (valueOf: (card: SheetCard) => number) =>
  ({ card }: SheetStarter): number =>
    card !== null && card.games >= LEADERBOARD_MIN_GAMES ? valueOf(card) : 0;

/** Le meilleur sur une mesure ; à égalité, le mieux noté, puis par pseudo. Null si elle est nulle pour tous. */
function leader(starters: readonly SheetStarter[], valueOf: (starter: SheetStarter) => number) {
  const [best] = starters
    .map((starter) => ({ starter, value: valueOf(starter) }))
    .filter(({ value }) => value > 0)
    .sort(
      (a, b) =>
        b.value - a.value ||
        (b.starter.card?.rating ?? 0) - (a.starter.card?.rating ?? 0) ||
        compareNames(a.starter.nickname, b.starter.nickname) ||
        compareStrings(a.starter.playerId, b.starter.playerId),
    );
  if (best === undefined) return null;
  const { playerId, nickname } = best.starter;
  return { player: { playerId, nickname }, value: best.value };
}
