import {
  encounters,
  permanentTeam,
  playerAverages,
  seasonTeam,
  seasonTeammates,
  teamsAreRosters,
  type BadgeKind,
  type EditionType,
  type Encounter,
  type LineupLine,
  type RatingBreakdown,
  type RecentForm,
  type Role,
  type StoryGame,
  type Tier,
} from '@arrakis/backend/domain';
import { profileCheck } from '../../shared/identity/profile-check.ts';
import type { CardTeam, TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { PlayerCustomization } from './customization.ts';

/** L'adresse d'une fiche dans le site, pour une saison ; null : toute sa carrière. */
export const playerPath = (playerId: string, seasonId: string | null): string =>
  `/player/${playerId}${seasonId === null ? '' : `?season=${seasonId}`}`;

/** L'adresse d'une fiche sur le site ouvert, sans les filtres de l'historique : le lien à partager. */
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
  /** Absent si le classement de cette saison n'a pas pu être lu. */
  readonly ranking?: SeasonRanking | undefined;
}

/** Ce que la page lit du classement d'une saison (vue `leaderboard_view`). */
export interface SeasonRanking {
  /** Sa position (glossaire) ; null s'il n'est pas classé. */
  readonly position: { readonly rank: number; readonly rankedCount: number } | null;
  /** Le palier de chaque joueur noté. */
  readonly tiers: ReadonlyMap<string, Tier>;
}

/** Un titre gagné (glossaire), sous le nom de son édition. */
export interface WonTitle {
  readonly editionId: string;
  readonly name: string;
  /** Null hors saison. */
  readonly seasonId: string | null;
  /** L'équipe permanente avec qui il l'a gagné, ou null. */
  readonly teamTag: string | null;
}

/** Un des dix joueurs d'un de ses matchs. */
export interface LineupPlayer extends LineupLine {
  readonly nickname: string;
  /** Son équipe dans ce match, telle que le match la nomme. */
  readonly team: string;
}

/** Ce que disent les matchs de ses éditions (ADR 0081). */
export interface PlayerStory {
  /** Du plus récent au premier. */
  readonly titles: readonly WonTitle[];
  readonly lineups: readonly LineupPlayer[];
}

/** Un match du joueur (vue `player_matches_view`). */
export interface PlayedMatch extends StoryGame {
  readonly editionName: string;
  readonly matchday: number | null;
  readonly role: Role;
  /** 0 s'il n'est pas connu. */
  readonly gold: number;
}

/** Une étape de la frise du joueur (vue `player_timeline_view`) : sa note après une publication. */
export interface TimelineStepView {
  readonly seasonId: string;
  readonly publicationId: string;
  /** Date et heure ISO. */
  readonly publishedAt: string;
  readonly editionName: string;
  /** Null si cette publication lui a donné sa première note de la saison. */
  readonly ratingBefore: number | null;
  readonly rating: number;
  readonly tier: Tier;
}

/** Une étape de sa frise, avec le nom de sa saison. */
export interface NamedStep extends TimelineStepView {
  readonly seasonName: string;
}

/** Un badge gagné dans une édition (vue `player_badges_view`). */
export interface BadgeWinView {
  readonly kind: BadgeKind;
  /** Combien de fois dans cette édition. */
  readonly count: number;
  readonly editionId: string;
  readonly editionName: string;
  readonly editionType: EditionType;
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
  /** Les joueurs sans fiche : archivés ou fusionnés. Null si leur lecture échoue. */
  readonly hiddenPlayerIds: ReadonlySet<string> | null;
  /** Absente si ces matchs n'ont pas pu être lus : la page s'en passe. */
  readonly story?: PlayerStory | undefined;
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

/** Les étapes de ces saisons, de la plus ancienne à la plus récente ; aucune si la frise manque. */
export const stepsIn = (
  timeline: PlayerPageData['timeline'] = [],
  /** De la plus récente à la première. */
  seasons: readonly PlayerSeason[],
): readonly NamedStep[] =>
  seasons
    .toReversed()
    .flatMap(({ seasonId, name }) =>
      timeline
        .filter((step) => step.seasonId === seasonId)
        .map((step) => ({ ...step, seasonName: name })),
    );

/** Ce que la page raconte : les parties et les titres d'une saison ; null : de toute sa carrière. */
export function toldIn(
  { matches, story }: Pick<PlayerPageData, 'matches' | 'story'>,
  season: PlayerSeason | null,
): { readonly games: readonly PlayedMatch[]; readonly titles: readonly WonTitle[] } {
  const isTold = ({ seasonId }: { readonly seasonId: string | null }) =>
    season === null || seasonId === season.seasonId;
  return { games: matches.filter(isTold), titles: story?.titles.filter(isTold) ?? [] };
}

/**
 * À partir de combien de parties en tout la page montre un pourcentage de victoires ou un bilan ; en dessous,
 * un seul match le ferait bondir (maquette). Un choix d'affichage, pas le minimum du classement
 * (`LEADERBOARD_MIN_GAMES`), même s'il vaut cinq lui aussi.
 */
export const GAMES_FOR_WINRATE = 5;

/** A-t-il pris part à une édition ? Un événement externe n'a pas de match : seul un badge le dit. */
export const hasTakenPart = ({
  matches,
  badges = [],
}: Pick<PlayerPageData, 'matches' | 'badges'>): boolean => matches.length > 0 || badges.length > 0;

/** Une seule saison et quelques parties : la maquette lui montre moins de blocs, et plus simples. */
export const isShortCareer = ({
  seasons,
  matches,
}: Pick<PlayerPageData, 'seasons' | 'matches'>): boolean =>
  seasons.length === 1 && matches.length > 0 && matches.length < GAMES_FOR_WINRATE;

/** Ses moyennes dans cette saison ou sa carrière ; null : trop peu de parties, « Son jeu » ne paraît pas. */
export const shownAverages = (player: PlayerPageData, season: PlayerSeason | null) =>
  isShortCareer(player) ? null : playerAverages(toldIn(player, season).games);

/** Un joueur croisé dans ses matchs, tel que la page le montre. */
export interface ShownPlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly role: Role;
  /** Dans la saison montrée ; null s'il n'y a pas de note, ou si le classement n'a pas pu être lu. */
  readonly tier: Tier | null;
  /** Faux aussi quand on ne sait pas : son lien pourrait mener à « introuvable » (ADR 0081). */
  readonly hasProfile: boolean;
}

/** Les parties que raconte ce profil : celles de sa saison, ou toutes s'il n'a jamais eu de note. */
export const gamesTold = (
  matches: readonly PlayedMatch[],
  { season, seasonId }: PlayerProfile,
): readonly PlayedMatch[] =>
  season === null ? matches : matches.filter((match) => match.seasonId === seasonId);

/** L'équipe en face dans chacun de ses matchs, sous son nom ; un match qu'on n'a pas lu n'y est pas. */
export function opponentsOf(
  { story, matches, teams }: Pick<PlayerPageData, 'story' | 'matches' | 'teams'>,
  playerId: string,
): ReadonlyMap<string, string> {
  const linesOf = Map.groupBy(story?.lineups ?? [], ({ matchId }) => matchId);
  return new Map(
    matches.flatMap(({ matchId, editionType }) => {
      const lines = linesOf.get(matchId) ?? [];
      const own = lines.find((line) => line.playerId === playerId);
      const other = lines.find((line) => own !== undefined && line.side !== own.side);
      if (other === undefined) return [];
      // Une équipe d'un soir peut porter le nom d'une équipe permanente (ADR 0068).
      const team = teamsAreRosters(editionType) ? permanentTeam(teams, other.team) : undefined;
      return [[matchId, team?.name ?? other.team]];
    }),
  );
}

/** Ce qui dit qui il a croisé. */
type EncounterSource = Pick<PlayerPageData, 'story' | 'matches' | 'hiddenPlayerIds'>;

/** Avec qui il a joué dans ce que montre ce profil ; null sans ses matchs. */
export function teammatesIn(
  { story, matches, teams, hiddenPlayerIds }: EncounterSource & Pick<PlayerPageData, 'teams'>,
  profile: PlayerProfile,
  ranking: SeasonRanking | undefined,
): { readonly playedFor: 'team' | 'anyTeam'; readonly teammates: readonly ShownPlayer[] } | null {
  if (story === undefined) return null;
  const { playerId, teamTag } = profile;
  const games = gamesTold(matches, profile);
  const lines = lineupsOf(story, games);
  const team = teamTag === null ? null : (permanentTeam(teams, teamTag) ?? null);
  const { playedFor, teammates } = seasonTeammates({ playerId, team, games, lines }, teams);
  return { playedFor, teammates: shownPlayers(teammates, { lines, hiddenPlayerIds, ranking }) };
}

/** Les joueurs de ces matchs. */
function lineupsOf(story: PlayerStory, games: readonly PlayedMatch[]): readonly LineupPlayer[] {
  const played = new Set(games.map(({ matchId }) => matchId));
  return story.lineups.filter(({ matchId }) => played.has(matchId));
}

/** Une rencontre (glossaire), telle que la page la montre. */
export type ShownEncounter = ShownPlayer & Encounter;

/** Ses rencontres dans une saison, ou dans toute sa carrière (null) ; null sans ses matchs. */
export function encountersIn(
  { story, matches, hiddenPlayerIds }: EncounterSource,
  { playerId }: PlayerProfile,
  season: PlayerSeason | null,
  /** Le classement de la saison montrée : celui de la dernière, pour toute sa carrière. */
  ranking: SeasonRanking | undefined,
): Readonly<Record<'teammates' | 'opponents', readonly ShownEncounter[]>> | null {
  if (story === undefined) return null;
  const lines = lineupsOf(story, toldIn({ matches, story }, season).games);
  const { teammates, opponents } = encounters(lines, playerId);
  return {
    teammates: shownPlayers(teammates, { lines, hiddenPlayerIds, ranking }),
    opponents: shownPlayers(opponents, { lines, hiddenPlayerIds, ranking }),
  };
}

/**
 * Leur nom, leur palier et leur lien. Le palier est celui de la saison montrée (la dernière du
 * joueur, pour sa carrière) ; sans note cette saison-là, aucun.
 */
function shownPlayers(
  met: readonly Encounter[],
  {
    lines,
    hiddenPlayerIds,
    ranking,
  }: Pick<PlayerPageData, 'hiddenPlayerIds'> & {
    readonly lines: readonly LineupPlayer[];
    readonly ranking: SeasonRanking | undefined;
  },
): readonly ShownEncounter[] {
  const nicknames = new Map(lines.map((line) => [line.playerId, line.nickname]));
  const hasProfile = profileCheck({ hiddenPlayerIds });
  return met.map((player) => ({
    ...player,
    nickname: nicknames.get(player.playerId) ?? '',
    tier: ranking?.tiers.get(player.playerId) ?? null,
    hasProfile: hasProfile(player.playerId),
  }));
}
