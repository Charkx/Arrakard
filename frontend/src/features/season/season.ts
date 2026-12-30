import {
  rankLeaderboard,
  type LeaderboardOptions,
  type LeaderboardPlayer,
  type RecentForm,
  type Role,
  type SeasonReview,
  type SeasonReward,
  type Tier,
} from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';

/** Une saison, close ou en cours. */
export interface SeasonSummary {
  readonly seasonId: string;
  readonly name: string;
  readonly closed: boolean;
  readonly plannedEndDate: string | null;
  /** Une personne n'y reçoit qu'une récompense (ADR 0083) ; faux dans une saison close avant. */
  readonly oneRewardEach: boolean;
}

/** Un joueur dans la saison montrée : sa carte et sa ligne de classement. */
export interface SeasonPlayer extends LeaderboardPlayer {
  readonly teamTag: string | null;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly recentForm: RecentForm;
  readonly editionsPlayed: number;
}

/** Une récompense telle que la base la garde : elle dit déjà sa saison. */
export type ShownReward = SeasonReward extends infer Reward
  ? Reward extends SeasonReward
    ? Omit<Reward, 'seasonId'>
    : never
  : never;

/** Qui a gagné une récompense. Archivé, il garde son nom mais n'a plus de page. */
export interface RewardWinner {
  readonly nickname: string;
  readonly archived: boolean;
}

/** Les événements d'une saison : ceux qui ont des matchs publiés, et le prochain. */
export interface SeasonEvents {
  readonly played: number;
  readonly games: number;
  /** Le nom du prochain ; null s'il n'est pas annoncé. */
  readonly next: string | null;
}

/** La page d'une saison (glossaire) : son classement, ses cartes et ses récompenses. */
export interface SeasonPageData {
  /** Toutes les saisons, de la plus récente à la plus ancienne. */
  readonly seasons: readonly SeasonSummary[];
  /** La saison montrée ; null s'il n'y en a aucune, ou si l'adresse en demande une inconnue. */
  readonly season: SeasonSummary | null;
  readonly players: readonly SeasonPlayer[];
  /** Les équipes permanentes, pour les cartes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
  /** Null s'ils n'ont pas pu être lus : la page se passe de ses chiffres. */
  readonly events: SeasonEvents | null;
  /** Null si elles n'ont pas pu être lues : la page le dit, et garde ses cartes. */
  readonly rewards: readonly ShownReward[] | null;
  /** Les gagnants, par identifiant : l'un d'eux peut ne pas avoir de note de saison. */
  readonly winners: ReadonlyMap<string, RewardWinner>;
  /** La saison d'avant et ses joueurs, tant que celle-ci n'a pas de note ; null sinon. */
  readonly previous: {
    readonly season: SeasonSummary;
    readonly players: readonly SeasonPlayer[];
  } | null;
}

/** Le bilan de saison d'un joueur (glossaire), que sa carte complète. */
export interface PlayerSeasonReview extends Pick<
  SeasonReview,
  'startRating' | 'position' | 'eventMvpTitles'
> {
  readonly bestEdition: { readonly name: string; readonly gain: number } | null;
}

/** Une ligne du classement d'une saison. */
export interface RankedPlayer {
  readonly rank: number;
  readonly player: SeasonPlayer;
}

/**
 * Le classement d'une saison : l'ordre et les rangs viennent du domaine. Une saison close garde ses
 * joueurs archivés, comme ses récompenses (ADR 0058) : son premier reste son champion.
 */
export function rankSeason(
  players: readonly SeasonPlayer[],
  { closed }: Pick<SeasonSummary, 'closed'>,
  options: LeaderboardOptions = {},
): readonly RankedPlayer[] {
  const byId = new Map(players.map((player) => [player.playerId, player]));
  return rankLeaderboard(
    closed ? players.map((player) => ({ ...player, archived: false })) : players,
    options,
  ).flatMap(({ playerId, rank }) => {
    const player = byId.get(playerId);
    return player ? [{ rank, player }] : [];
  });
}

/**
 * Les cartes de la saison, de la meilleure note à la moins bonne, dès la première partie. Les
 * archivés y restent : la page dit qui a joué.
 */
export function seasonCards(
  players: readonly SeasonPlayer[],
  role?: Role,
): readonly SeasonPlayer[] {
  return rankSeason(players, { closed: true }, { minGames: 0, ...(role && { role }) }).map(
    ({ player }) => player,
  );
}
