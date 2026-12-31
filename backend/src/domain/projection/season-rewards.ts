import type { Facts, SeasonFact, SeasonRewardRules } from '../facts.ts';
import { LEADERBOARD_MIN_GAMES, rankLeaderboard } from '../leaderboard/leaderboard.ts';
import { rankSeasonMvps } from '../standings/season-mvp.ts';
import { compareStrings, nicknamesOf, type Played } from './played.ts';
import { gain } from './recap.ts';
import type { SeasonRating } from './season-ratings.ts';
import type { TimelineStep } from './timeline.ts';

/** Récompense de saison (glossaire) : ses règles et ses départages sont dans les ADR 0058 et 0083. */
export type SeasonReward = { readonly seasonId: string } & (
  | { readonly kind: 'seasonChampion'; readonly playerId: string }
  | { readonly kind: 'breakthrough'; readonly playerId: string }
  | { readonly kind: 'mostGames'; readonly playerId: string }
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

/** Les récompenses, dans l'ordre où elles sont rendues et relues. */
export const SEASON_REWARD_KINDS: readonly SeasonReward['kind'][] = [
  'seasonChampion',
  'mostImproved',
  'breakthrough',
  'mostGames',
  'mostEventMvps',
  'bestDuo',
];

/** La règle d'aujourd'hui : celle d'une saison ouverte, qu'elle garde à sa clôture (ADR 0083). */
export const CURRENT_REWARD_RULES: SeasonRewardRules = 'onePerPlayer';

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
    .toSorted((a, b) => compareStrings(a.id, b.id))
    .flatMap((season) => {
      const { id } = season;
      const ranked = rankSeason(
        seasonRatings.filter((r) => r.seasonId === id),
        nicknameOf,
      );
      const context: RewardContext = { id, facts, played, timeline, ranked, nicknameOf };
      const solo = isOnePerPlayer(season) ? onePerPlayer(context) : cumulative(context);
      return [...solo, ...bestDuo(context)];
    });
}

/** Une saison ouverte suit la règle d'aujourd'hui ; une saison close, celle de sa clôture. */
export const isOnePerPlayer = ({
  closedAt,
  rewardRules,
}: Pick<SeasonFact, 'closedAt' | 'rewardRules'>): boolean =>
  (closedAt === undefined ? CURRENT_REWARD_RULES : rewardRules) === 'onePerPlayer';

/** Une récompense gagnée seul : toutes, sauf le duo. */
type SoloReward = Exclude<SeasonReward, { kind: 'bestDuo' }>;

/** La règle d'origine (ADR 0058) : chaque récompense va à son premier candidat. */
const cumulative = (context: RewardContext): SoloReward[] =>
  [seasonChampion, mostImproved, breakthrough, mostEventMvps].flatMap((candidates) =>
    candidates(context).slice(0, 1),
  );

/**
 * Une seule récompense par personne (ADR 0083) : chacune va à son premier candidat encore sans
 * récompense. L'ordre des `award` décide de ce que garde un joueur qui en mérite plusieurs.
 */
function onePerPlayer(context: RewardContext): SoloReward[] {
  const rewarded = new Set<string>();
  const award = (candidates: readonly SoloReward[]): SoloReward[] => {
    const winner = candidates.find(({ playerId }) => !rewarded.has(playerId));
    if (winner === undefined) return [];
    rewarded.add(winner.playerId);
    return [winner];
  };
  const champion = award(seasonChampion(context));
  const mvp = award(mostEventMvps(context));
  const revelation = award(breakthrough(context));
  const improved = award(mostImproved(context));
  // La dernière servie, et seulement sans révélation : elle en prend la place.
  const loyal = revelation.length === 0 ? award(mostGames(context)) : [];
  return [...champion, ...mvp, ...revelation, ...improved, ...loyal].sort(
    (a, b) => SEASON_REWARD_KINDS.indexOf(a.kind) - SEASON_REWARD_KINDS.indexOf(b.kind),
  );
}

/**
 * Les classés de la saison. Les archivés y restent, comme au classement affiché d'une saison
 * close ; celui de la saison en cours les cache (ADR 0058).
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

// Chaque récompense rend tous ses candidats, le meilleur d'abord.

function seasonChampion({ id, ranked }: RewardContext): SoloReward[] {
  return ranked.map(({ playerId }) => ({ seasonId: id, kind: 'seasonChampion', playerId }));
}

function mostImproved({ id, ranked, timeline }: RewardContext): SoloReward[] {
  const steps = timeline.filter((step) => step.seasonId === id);
  return ranked
    .flatMap(({ playerId, rating }) => {
      const first = steps.find((step) => step.playerId === playerId);
      if (!first) return [];
      return { playerId, ratingBefore: first.rating.rating, ratingAfter: rating.rating };
    })
    .filter((p) => p.ratingAfter > p.ratingBefore)
    .sort((a, b) => gain(b) - gain(a))
    .map((best) => ({ seasonId: id, kind: 'mostImproved', ...best }));
}

function breakthrough({ id, ranked, played }: RewardContext): SoloReward[] {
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
    .map(({ playerId }) => ({ seasonId: id, kind: 'breakthrough', playerId }));
}

/** Le tri est stable : à nombre de parties égal, le mieux classé passe devant. */
function mostGames({ id, ranked }: RewardContext): SoloReward[] {
  return ranked
    .toSorted((a, b) => b.stats.games - a.stats.games)
    .map(({ playerId }) => ({ seasonId: id, kind: 'mostGames', playerId }));
}

function mostEventMvps({ id, facts, nicknameOf }: RewardContext): SoloReward[] {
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
  return rankSeasonMvps(events, nicknameOf).map(({ playerId, titles }) => ({
    seasonId: id,
    kind: 'mostEventMvps',
    playerId,
    titles,
  }));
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
