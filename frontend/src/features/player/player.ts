import {
  seasonTeam,
  type BadgeKind,
  type RatingBreakdown,
  type RecentForm,
  type Role,
  type StoryGame,
  type Tier,
} from '@arrakis/backend/domain';
import type { CardTeam, TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { PlayerCustomization } from './customization.ts';

/** L'adresse d'une fiche dans le site, pour une saison ; null : toute sa carrière. */
export const playerPath = (playerId: string, seasonId: string | null): string =>
  `/player/${playerId}${seasonId === null ? '' : `?season=${seasonId}`}`;

/** L'adresse d'une fiche sur le site ouvert, sans son onglet : le lien à partager. */
export const playerUrl = (playerId: string, season: PlayerSeason | null): string =>
  window.location.origin + playerPath(playerId, season?.seasonId ?? null);

/**
 * Ce que le profil montre d'un joueur dans une saison : celle en cours (vue
 * `player_profile_view`), ou une saison passée (`profileIn`).
 */
export interface PlayerProfile {
  readonly playerId: string;
  readonly nickname: string;
  readonly teamTag: string | null;
  readonly teamName: string | null;
  /** De quoi mener à la page de son équipe ; null si elle n'a pas été lue. */
  readonly teamId: string | null;
  /** La couleur de son équipe, ou null. */
  readonly teamColor: string | null;
  /** La saison montrée ; null entre deux saisons, pour un joueur qui n'a pas encore de note. */
  readonly seasonId: string | null;
  readonly seasonName: string | null;
  /** Sa note de cette saison ; null s'il n'y a pas encore joué. */
  readonly season: SeasonRatingView | null;
}

/** L'équipe que montre sa carte ; null s'il n'en a pas. */
export const teamOf = ({ teamTag, teamName, teamId, teamColor }: PlayerProfile): CardTeam | null =>
  teamTag === null
    ? null
    : { id: teamId, tag: teamTag, name: teamName ?? teamTag, color: teamColor };

export interface SeasonRatingView {
  readonly role: Role;
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winrate: number;
  readonly kda: number;
  readonly recentForm: RecentForm;
  readonly previousRating: number | null;
  readonly editionsPlayed: number;
  /** Les champions les plus joués de la saison, trois au plus. */
  readonly topChampions: readonly string[];
  /** L'explication de la note, calculée par le domaine et écrite dans la base. */
  readonly breakdown: RatingBreakdown;
}

/** Une saison où le joueur a une note. */
export interface PlayerSeason {
  readonly seasonId: string;
  readonly name: string;
  readonly rating: SeasonRatingView;
}

/** Un match du joueur (vue `player_matches_view`). */
export interface PlayedMatch extends StoryGame {
  readonly editionName: string;
  readonly matchday: number | null;
  readonly role: Role;
}

/** Une étape de la frise du joueur (vue `player_timeline_view`) : sa carte après une publication. */
export interface TimelineStepView {
  readonly seasonId: string;
  readonly publicationId: string;
  /** Date et heure ISO. */
  readonly publishedAt: string;
  readonly editionName: string;
  /** Null si cette publication lui a donné sa première note de la saison. */
  readonly ratingBefore: number | null;
  readonly rating: number;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly tier: Tier;
  readonly role: Role;
  readonly games: number;
  readonly editionsPlayed: number;
  readonly topChampions: readonly string[];
}

/** Un badge gagné dans une édition (vue `player_badges_view`). */
export interface BadgeWinView {
  readonly kind: BadgeKind;
  /** Combien de fois dans cette édition. */
  readonly count: number;
  readonly editionId: string;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  /** La saison de l'édition ; null hors saison, ou tant que la base en ligne ne la dit pas. */
  readonly seasonId: string | null;
}

/** Un joueur fusionné dans un autre : son ancien lien mène au joueur conservé. */
export interface MergedPlayer {
  readonly mergedInto: string;
}

export interface PlayerPageData {
  readonly profile: PlayerProfile;
  /** Tous ses matchs, toutes saisons confondues. */
  readonly matches: readonly PlayedMatch[];
  /** De la plus récente à la première. */
  readonly seasons: readonly PlayerSeason[];
  /** Les équipes permanentes : elles nomment la sienne dans une saison passée. */
  readonly teams: readonly TeamWithColor[];
  /** Absente tant que la base en ligne n'a pas la vue, ou si elle n'a pas pu être lue (ADR 0055). */
  readonly customization?: PlayerCustomization | undefined;
  /**
   * Sa frise de toutes ses saisons, de la plus ancienne étape à la plus récente. Absente tant
   * que la base en ligne n'a pas la vue, ou si elle n'a pas pu être lue (ADR 0056).
   */
  readonly timeline?: readonly TimelineStepView[] | undefined;
  /**
   * Ses badges, une ligne par édition. Absents tant que la base en ligne n'a pas la vue, ou
   * s'ils n'ont pas pu être lus (ADR 0061).
   */
  readonly badges?: readonly BadgeWinView[] | undefined;
}

/** Le profil d'un joueur tel que cette saison le montre : sa note et son équipe d'alors. */
export function profileIn(
  { profile, matches, teams }: Pick<PlayerPageData, 'profile' | 'matches' | 'teams'>,
  season: PlayerSeason | null,
): PlayerProfile {
  if (season === null || season.seasonId === profile.seasonId) return profile;
  const { seasonId, name, rating } = season;
  const games = matches.filter((match) => match.seasonId === seasonId);
  const team = seasonTeam({ isActive: false, games }, null, teams);
  return {
    ...profile,
    seasonId,
    seasonName: name,
    season: rating,
    teamTag: team?.tag ?? null,
    teamName: team?.name ?? null,
    teamId: team?.id ?? null,
    teamColor: team?.color ?? null,
  };
}
