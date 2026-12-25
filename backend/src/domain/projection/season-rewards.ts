import type { Facts } from '../facts.ts';
import { LEADERBOARD_MIN_GAMES, rankLeaderboard } from '../leaderboard/leaderboard.ts';
import { rankSeasonMvps } from '../standings/season-mvp.ts';
import { compareStrings, nicknamesOf, type Played } from './played.ts';
import { gain } from './recap.ts';
import type { SeasonRating } from './season-ratings.ts';
import type { TimelineStep } from './timeline.ts';

/** Récompense de saison (glossaire) : ses règles et ses départages sont dans l'ADR 0058. */
export type SeasonReward = { readonly seasonId: string } & (
  | { readonly kind: 'seasonChampion'; readonly playerId: string }
  | { readonly kind: 'breakthrough'; readonly playerId: string }
  | {
      readonly kind: 'mostImproved';
      readonly playerId: string;
      /** Sa note après la première étape de sa frise dans la saison. */
      readonly ratingBefore: number;
      readonly ratingAfter: number;
    }
  | { readonly kind: 'mostEventMvps'; readonly playerId: string; readonly titles: number }
  | {
      readonly kind: 'bestDuo';
      /** Le mieux classé d'abord. */
      readonly playerIds: readonly [string, string];
      readonly games: number;
      readonly wins: number;
    }
);

/** Les récompenses, dans l'ordre où elles sont calculées et relues. */
export const SEASON_REWARD_KINDS: readonly SeasonReward['kind'][] = [
  'seasonChampion',
  'mostImproved',
  'breakthrough',
  'mostEventMvps',
  'bestDuo',
];

/** Combien de matchs un duo doit avoir joués ensemble. */
const DUO_MIN_GAMES = LEADERBOARD_MIN_GAMES;

/** Ce que les récompenses lisent : les faits, et les projections déjà calculées. */
interface RewardContext {
  /** La saison à récompenser ; `facts`, `played` et `timeline` les couvrent toutes. */
  readonly id: string;
  readonly facts: Facts;
  readonly played: readonly Played[];
  readonly timeline: readonly TimelineStep[];
  /** Les joueurs classés de la saison, du premier au dernier. */
  readonly ranked: readonly SeasonRating[];
  readonly nicknameOf: (playerId: string) => string;
}

/**
 * Les récompenses de chaque saison, close ou en cours. Une récompense que personne ne
 * gagne manque.
 */
export function projectSeasonRewards(
  facts: Facts,
  played: readonly Played[],
  seasonRatings: readonly SeasonRating[],
  timeline: readonly TimelineStep[],
): SeasonReward[] {
  const nicknameOf = nicknamesOf(facts);

  return facts.seasons
    .map(({ id }) => id)
    .sort(compareStrings)
    .flatMap((id) => {
      const ranked = rankSeason(
        seasonRatings.filter((r) => r.seasonId === id),
        nicknameOf,
      );
      const context: RewardContext = { id, facts, played, timeline, ranked, nicknameOf };
      return [
        ...seasonChampion(context),
        ...mostImproved(context),
        ...breakthrough(context),
        ...mostEventMvps(context),
        ...bestDuo(context),
      ];
    });
}

/**
 * Les classés de la saison. Les archivés y restent, à la différence du classement affiché.
 * Le tri est stable et les notes arrivent par identifiant : c'est lui qui départage deux
 * joueurs au même pseudo.
 */
export function rankSeason(
  ratings: readonly SeasonRating[],
  nicknameOf: (playerId: string) => string,
): SeasonRating[] {
  const byPlayer = new Map(ratings.map((r) => [r.playerId, r]));
  return rankLeaderboard(
    ratings.map(({ playerId, dominantRole, rating, stats }) => ({
      playerId,
      nickname: nicknameOf(playerId),
      role: dominantRole,
      divisions: [],
      rating: rating.rating,
      winrate: stats.winrate,
      kda: stats.kda,
      games: stats.games,
      archived: false,
    })),
  ).flatMap(({ playerId }) => byPlayer.get(playerId) ?? []);
}

function seasonChampion({ id, ranked }: RewardContext): SeasonReward[] {
  return ranked
    .slice(0, 1)
    .map(({ playerId }) => ({ seasonId: id, kind: 'seasonChampion', playerId }));
}

function mostImproved({ id, ranked, timeline }: RewardContext): SeasonReward[] {
  const steps = timeline.filter((step) => step.seasonId === id);
  return ranked
    .flatMap(({ playerId, rating }) => {
      const first = steps.find((step) => step.playerId === playerId);
      if (!first) return [];
      return { playerId, ratingBefore: first.rating.rating, ratingAfter: rating.rating };
    })
    .filter((p) => p.ratingAfter > p.ratingBefore)
    .sort((a, b) => gain(b) - gain(a))
    .slice(0, 1)
    .map((best) => ({ seasonId: id, kind: 'mostImproved', ...best }));
}

function breakthrough({ id, ranked, played }: RewardContext): SeasonReward[] {
  // Les performances sont dans l'ordre où elles ont été jouées.
  const start = played.find((p) => p.edition.seasonId === id)?.edition.date;
  if (start === undefined) return [];
  const veterans = new Set(
    played
      .filter(({ edition }) => edition.seasonId !== null && edition.seasonId !== id)
      .filter(({ edition }) => edition.date < start)
      .map((p) => p.fact.playerId),
  );
  // Dans la première saison, personne n'a de saison passée : ce n'est pas une révélation.
  if (veterans.size === 0) return [];
  return ranked
    .filter(({ playerId }) => !veterans.has(playerId))
    .slice(0, 1)
    .map(({ playerId }) => ({ seasonId: id, kind: 'breakthrough', playerId }));
}

function mostEventMvps({ id, facts, nicknameOf }: RewardContext): SeasonReward[] {
  const events = facts.editions
    .filter((edition) => edition.seasonId === id)
    .map(({ id: editionId, eventMvpPlayerId }) => ({
      ...(eventMvpPlayerId !== undefined && { eventMvpPlayerId }),
      matchMvpPlayerIds: facts.matches
        .filter((m) => m.editionId === editionId)
        .flatMap((m) => m.mvpPlayerId ?? []),
    }))
    // Le tri du classement MVP est stable : l'identifiant départage deux pseudos identiques.
    .sort((a, b) => compareStrings(a.eventMvpPlayerId ?? '', b.eventMvpPlayerId ?? ''));
  return rankSeasonMvps(events, nicknameOf)
    .slice(0, 1)
    .map(({ playerId, titles }) => ({ seasonId: id, kind: 'mostEventMvps', playerId, titles }));
}

/** Un joueur classé : son rang (0 = premier) et sa note. */
interface Partner {
  readonly playerId: string;
  readonly rank: number;
  readonly rating: number;
}

/** Deux joueurs classés, le mieux classé d'abord, et leurs matchs du même côté. */
interface Duo {
  readonly first: Partner;
  readonly second: Partner;
  readonly games: number;
  readonly wins: number;
}

function bestDuo(context: RewardContext): SeasonReward[] {
  return countDuos(context)
    .filter(({ games }) => games >= DUO_MIN_GAMES)
    .sort(compareDuos)
    .slice(0, 1)
    .map(({ first, second, games, wins }) => ({
      seasonId: context.id,
      kind: 'bestDuo',
      playerIds: [first.playerId, second.playerId],
      games,
      wins,
    }));
}

/** Les duos de joueurs classés, avec leurs matchs et leurs victoires ensemble. */
function countDuos({ id, ranked, played }: RewardContext): Duo[] {
  const partners = new Map(
    ranked.map(({ playerId, rating }, rank): [string, Partner] => [
      playerId,
      { playerId, rank, rating: rating.rating },
    ]),
  );
  const sides = Map.groupBy(
    played.filter((p) => p.counts && p.edition.seasonId === id),
    (p) => JSON.stringify([p.match.id, p.fact.side]),
  );

  const duos = new Map<string, Duo>();
  for (const side of sides.values()) {
    const won = side[0]?.fact.result === 'win';
    const mates = side
      .flatMap((p) => partners.get(p.fact.playerId) ?? [])
      .sort((a, b) => a.rank - b.rank);
    for (const [i, first] of mates.entries()) {
      for (const second of mates.slice(i + 1)) {
        const key = JSON.stringify([first.playerId, second.playerId]);
        const { games, wins } = duos.get(key) ?? { games: 0, wins: 0 };
        duos.set(key, { first, second, games: games + 1, wins: wins + (won ? 1 : 0) });
      }
    }
  }
  return [...duos.values()];
}

/** Le winrate exact (en produit croisé), puis les matchs ensemble, les notes et les rangs. */
const compareDuos = (a: Duo, b: Duo): number =>
  b.wins * a.games - a.wins * b.games ||
  b.games - a.games ||
  ratingSum(b) - ratingSum(a) ||
  a.first.rank - b.first.rank ||
  a.second.rank - b.second.rank;

const ratingSum = ({ first, second }: Duo): number => first.rating + second.rating;
