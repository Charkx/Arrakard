import type {
  EditionType,
  RatingBreakdown,
  RecentForm,
  Role,
  StoredLook,
  Tier,
} from '@arrakis/backend/domain';
import type { PlayedMatch } from '../../../features/player/player.ts';

/** Sa note d'une saison, comme la table `player_season_ratings` et la vue du profil la donnent. */
export interface SeasonRatingRow {
  readonly dominant_role: Role;
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winrate: number;
  readonly kda: number | string;
  readonly recent_form: RecentForm;
  readonly previous_rating: number | null;
  readonly breakdown: RatingBreakdown;
}

/** Une ligne de la vue `player_profile_view` (migration 20261114000000_player_profile.sql). */
export interface PlayerProfileViewRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly team_tag: string | null;
  readonly team_name: string | null;
  readonly season_id: string | null;
  readonly season_name: string | null;
  readonly dominant_role: Role | null;
  readonly rating: number | null;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winrate: number;
  readonly kda: number | string;
  readonly recent_form: RecentForm;
  readonly previous_rating: number | null;
  readonly editions_played: number;
  readonly top_champions: readonly string[];
  readonly breakdown: RatingBreakdown | null;
}

/** Une ligne de la vue `player_matches_view`. */
export interface PlayerMatchViewRow {
  readonly match_id: string;
  readonly edition_id: string;
  readonly edition_name: string;
  readonly edition_type: EditionType;
  readonly edition_date: string;
  readonly season_id: string | null;
  readonly match_number: number;
  readonly matchday: number | null;
  readonly role: Role;
  readonly champion: string;
  readonly result: PlayedMatch['result'];
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly gold: number;
  readonly duration_seconds: number;
  /** Son équipe, sous son texte actuel (ADR 0068). */
  readonly team: string;
}

/** Le titre et le fond enregistrés, tels que la base les garde. */
export interface LookRow {
  readonly title: string | null;
  readonly background: string | null;
}

/** La v1 écrivait « default » quand le joueur n'avait pas choisi de fond. */
export const toLook = ({ title, background }: LookRow): StoredLook => ({
  title,
  background: background === 'default' ? null : background,
});
