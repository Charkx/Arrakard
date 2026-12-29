import {
  rankLeaderboard,
  type LeaderboardPlayer,
  type SeasonReview,
  type SeasonReward,
  type Tier,
} from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';

/** Une saison de l'album : close, ou en cours (un aperçu). */
export interface AlbumSeason {
  readonly seasonId: string;
  readonly name: string;
  readonly closed: boolean;
  readonly plannedEndDate: string | null;
}

/** La carte d'un joueur dans la saison de l'album. */
export interface AlbumCard extends LeaderboardPlayer {
  readonly teamTag: string | null;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly editionsPlayed: number;
}

/** Une récompense telle que la base la garde : elle dit déjà sa saison. */
export type AlbumReward = SeasonReward extends infer Reward
  ? Reward extends SeasonReward
    ? Omit<Reward, 'seasonId'>
    : never
  : never;

/** Qui a gagné une récompense. Archivé, il garde son nom mais n'a plus de page. */
export interface RewardWinner {
  readonly nickname: string;
  readonly archived: boolean;
}

/** L'album d'une saison (glossaire) : ses cartes et ses récompenses. */
export interface AlbumData {
  /** Toutes les saisons, de la plus récente à la plus ancienne. */
  readonly seasons: readonly AlbumSeason[];
  /** La saison montrée ; null s'il n'y en a aucune, ou si l'adresse en demande une inconnue. */
  readonly season: AlbumSeason | null;
  readonly players: readonly AlbumCard[];
  /** Les équipes permanentes, pour les cartes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
  /** Null si elles n'ont pas pu être lues : la page le dit, et garde ses cartes. */
  readonly rewards: readonly AlbumReward[] | null;
  /** Les gagnants, par identifiant : l'un d'eux peut ne pas avoir de note de saison. */
  readonly winners: ReadonlyMap<string, RewardWinner>;
}

/** Le bilan de saison d'un joueur (glossaire), que sa carte complète. */
export interface PlayerSeasonReview extends Pick<
  SeasonReview,
  'startRating' | 'position' | 'eventMvpTitles'
> {
  readonly bestEdition: { readonly name: string; readonly gain: number } | null;
}

/**
 * Les cartes de la saison, de la meilleure note à la moins bonne, dès la première partie.
 * Les archivés y restent : l'album dit qui a joué, comme les récompenses (ADR 0058).
 */
export function albumCards(players: readonly AlbumCard[]): readonly AlbumCard[] {
  const byId = new Map(players.map((player) => [player.playerId, player]));
  return rankLeaderboard(
    players.map((player) => ({ ...player, archived: false })),
    { minGames: 0 },
  ).flatMap(({ playerId }) => byId.get(playerId) ?? []);
}
