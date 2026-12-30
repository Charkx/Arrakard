import type { LiveStream } from '@arrakis/backend/domain';
import type { AlbumData, PlayerSeasonReview } from '../features/album/album.ts';
import type { CommentatorSheetData } from '../features/commentator-sheet/commentator-sheet.ts';
import type { ComparedMatch } from '../features/compare/compare.ts';
import type { EditionPageData } from '../features/edition/edition.ts';
import type { ListedEdition } from '../features/editions/editions.ts';
import type { GalleryData } from '../features/gallery/gallery.ts';
import type { HomeData } from '../features/home/home.ts';
import type { LeaderboardData } from '../features/leaderboard/leaderboard.ts';
import type { PublishedPatchNote } from '../features/patch-notes/patch-notes.ts';
import type { HistoryGame, HistorySeries, OpenedGame } from '../features/player/history.ts';
import type { MergedPlayer, PlayerPageData } from '../features/player/player.ts';
import type { QuickSearchData } from '../features/search/search.ts';
import type { TeamPageData } from '../features/team/team.ts';
import type { CardDetails, SeasonCardDetails } from '../shared/components/PlayerCard.tsx';
import type { RegisteredPlayer } from '../shared/registration/registration.ts';

/** Ce que les pages lisent. Le site lit la base ; les tests, des données en mémoire. */
export interface DataSource {
  /** L'accueil : les éditions, la saison active et le récap de la dernière publication. */
  loadHome(): Promise<HomeData>;
  /** Les chaînes suivies en direct, dans l'ordre. Échoue si on n'a pas pu le savoir. */
  loadLiveStatus(): Promise<readonly LiveStream[]>;
  loadLeaderboard(): Promise<LeaderboardData>;
  /** Les joueurs de la saison en cours avec leurs alias, sans les profils fusionnés. */
  loadGallery(): Promise<GalleryData>;
  /** Les joueurs notés de toutes les saisons, les équipes et les éditions : la recherche rapide. */
  loadQuickSearch(): Promise<QuickSearchData>;
  /** L'album d'une saison ; sans identifiant, la saison en cours, sinon la dernière close. */
  loadAlbum(seasonId: string | null): Promise<AlbumData>;
  /** Les champions et les badges que montrent les cartes de ces joueurs pour cette saison. */
  loadSeasonCardDetails(
    seasonId: string,
    playerIds: readonly string[],
  ): Promise<ReadonlyMap<string, SeasonCardDetails>>;
  /** Le bilan d'un joueur dans une saison ; null tant que le recalcul n'en a pas écrit. */
  loadSeasonReview(seasonId: string, playerId: string): Promise<PlayerSeasonReview | null>;
  /** Le profil et les matchs d'un joueur, le joueur qui l'a absorbé, ou null s'il n'existe pas. */
  loadPlayer(playerId: string): Promise<PlayerPageData | MergedPlayer | null>;
  /** Les séries d'un joueur, toutes saisons confondues, de la plus récente à la première. */
  loadPlayerHistory(playerId: string): Promise<readonly HistorySeries[]>;
  /** Les dix joueurs d'une de ses parties ; null si le match n'existe plus. */
  loadHistoryGame(game: Pick<HistoryGame, 'matchId' | 'seasonId'>): Promise<OpenedGame | null>;
  /** De quoi comparer deux joueurs, dans toutes les éditions où l'un des deux a joué (ADR 0085). */
  loadComparedMatches(
    editionIds: readonly string[],
    playerIds: readonly [string, string],
  ): Promise<readonly ComparedMatch[]>;
  /**
   * Ce que montrent les cartes de ces joueurs au-delà de leur note, comme sur leur profil. Ce qui
   * ne se lit pas manque, et la carte s'en passe.
   */
  loadCardDetails(playerIds: readonly string[]): Promise<ReadonlyMap<string, CardDetails>>;
  /**
   * L'adresse de la photo de chaque joueur qui en montre une ; null tant que la base en ligne n'a
   * pas la fonction (ADR 0075).
   */
  loadPlayerPhotos(): Promise<ReadonlyMap<string, string> | null>;
  /**
   * L'adresse du logo de chaque équipe qui en a un, archivées comprises ; null tant que la base en
   * ligne n'a pas la colonne (ADR 0079).
   */
  loadTeamLogos(): Promise<ReadonlyMap<string, string> | null>;
  /** Une équipe, archivée ou non : son roster et ses matchs ; null si elle n'existe pas. */
  loadTeam(teamId: string): Promise<TeamPageData | null>;
  /**
   * De quoi faire la fiche de match de deux équipes permanentes dans une édition ; null si
   * l'une des trois n'existe pas, si l'équipe est la même ou si l'édition n'en oppose pas.
   */
  loadCommentatorSheet(
    editionId: string,
    teamA: string,
    teamB: string,
  ): Promise<CommentatorSheetData | null>;
  /** Toutes les éditions, sans les archivées : la page Événements. */
  loadEditions(): Promise<readonly ListedEdition[]>;
  /** Une édition : son en-tête, son classement de soirée, ses matchs ; null si elle n'existe pas. */
  loadEdition(editionId: string): Promise<EditionPageData | null>;
  /**
   * Les inscrits à une édition, sans ordre garanti ; null tant que la base en
   * ligne n'a pas la vue (ADR 0054).
   */
  loadRegistrations(editionId: string): Promise<readonly RegisteredPlayer[] | null>;
  /** L'édition d'une publication, où mène l'ancienne adresse de son récap ; null si elle n'existe pas. */
  loadRecapEdition(publicationId: string): Promise<string | null>;
  /**
   * Les notes de patch, de la plus récente à la plus ancienne, avec leur avant/après sans les
   * joueurs archivés ; aucune tant que la base en ligne n'a pas la vue (ADR 0060).
   */
  loadPatchNotes(): Promise<readonly PublishedPatchNote[]>;
  /** Le numéro de la dernière formule (glossaire) ; 0 pour la formule d'origine. */
  loadFormulaNumber(): Promise<number>;
}
