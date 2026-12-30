import type {
  BadgeKind,
  MatchResult,
  RatingBreakdown,
  RecentForm,
  Role,
  SeasonScope,
  Tier,
} from '@arrakis/backend/domain';
import type { CardTeam } from '../../shared/identity/team-colors.ts';
import type { PlayerCustomization } from './customization.ts';

/** L'adresse d'une fiche sur le site ouvert, sans son onglet : le lien à partager. */
export const playerUrl = (playerId: string): string =>
  `${window.location.origin}/player/${playerId}`;

/** Ce que le profil sait d'un joueur (vue `player_profile_view`). */
export interface PlayerProfile {
  readonly playerId: string;
  readonly nickname: string;
  readonly teamTag: string | null;
  readonly teamName: string | null;
  /** De quoi mener à la page de son équipe ; null si elle n'a pas été lue. */
  readonly teamId: string | null;
  /** La couleur de son équipe, ou null. */
  readonly teamColor: string | null;
  /** La saison en cours ; null entre deux saisons. */
  readonly seasonId: string | null;
  readonly seasonName: string | null;
  /** La note de la saison en cours ; null si le joueur n'y a pas encore joué. */
  readonly season: SeasonRatingView | null;
}

/** L'équipe que montre sa carte ; null s'il n'en a pas. */
export const teamOf = ({ teamTag, teamName, teamColor }: PlayerProfile): CardTeam | null =>
  teamTag === null ? null : { tag: teamTag, name: teamName ?? teamTag, color: teamColor };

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

/** Un match du joueur (vue `player_matches_view`). */
export interface PlayedMatch {
  readonly matchId: string;
  readonly editionId: string;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly matchNumber: number;
  readonly matchday: number | null;
  /** Seuls les matchs de la saison active comptent dans la note live. */
  readonly seasonScope: SeasonScope;
  readonly role: Role;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
}

/** Une étape de la frise du joueur (vue `player_timeline_view`) : sa carte après une publication. */
export interface TimelineStepView {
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
  readonly matches: readonly PlayedMatch[];
  /** Absente tant que la base en ligne n'a pas la vue, ou si elle n'a pas pu être lue (ADR 0055). */
  readonly customization?: PlayerCustomization | undefined;
  /**
   * Sa frise de la saison active, de la plus ancienne étape à la plus récente. Absente tant
   * que la base en ligne n'a pas la vue, ou si elle n'a pas pu être lue (ADR 0056).
   */
  readonly timeline?: readonly TimelineStepView[] | undefined;
  /**
   * Ses badges, une ligne par édition. Absents tant que la base en ligne n'a pas la vue, ou
   * s'ils n'ont pas pu être lus (ADR 0061).
   */
  readonly badges?: readonly BadgeWinView[] | undefined;
}

/** Les matchs du plus récent au plus ancien : par date d'édition, puis par numéro de match. */
export function mostRecentFirst(matches: readonly PlayedMatch[]): PlayedMatch[] {
  return [...matches].sort(
    (a, b) =>
      b.editionDate.localeCompare(a.editionDate) ||
      b.editionId.localeCompare(a.editionId) ||
      b.matchNumber - a.matchNumber,
  );
}

/** Les matchs regroupés par édition, dans l'ordre où ils arrivent. */
export function byEdition(
  matches: readonly PlayedMatch[],
): { readonly editionId: string; readonly matches: readonly PlayedMatch[] }[] {
  const groups: { editionId: string; matches: PlayedMatch[] }[] = [];
  for (const match of matches) {
    const last = groups.at(-1);
    if (last?.editionId === match.editionId) last.matches.push(match);
    else groups.push({ editionId: match.editionId, matches: [match] });
  }
  return groups;
}
