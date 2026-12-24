import type { EditionPageData } from '../features/edition/edition.ts';
import type { ListedEdition } from '../features/editions/editions.ts';
import type { GalleryData } from '../features/gallery/gallery.ts';
import type { HomeData } from '../features/home/home.ts';
import type { LeaderboardData } from '../features/leaderboard/leaderboard.ts';
import type { MergedPlayer, PlayerPageData } from '../features/player/player.ts';
import type { RecapPageData } from '../features/recap/recap.ts';
import type { RegisteredPlayer } from '../shared/registration/registration.ts';

/** Ce que les pages lisent. Le site lit la base ; les tests, des données en mémoire. */
export interface DataSource {
  /** L'accueil : toutes les éditions, les joueurs et la fin prévue de la saison active. */
  loadHome(): Promise<HomeData>;
  loadLeaderboard(): Promise<LeaderboardData>;
  /** Les joueurs de la saison en cours avec leurs alias, sans les profils fusionnés. */
  loadGallery(): Promise<GalleryData>;
  /** Le profil et les matchs d'un joueur, le joueur qui l'a absorbé, ou null s'il n'existe pas. */
  loadPlayer(playerId: string): Promise<PlayerPageData | MergedPlayer | null>;
  /** Toutes les éditions, sans les archivées : la page Événements. */
  loadEditions(): Promise<readonly ListedEdition[]>;
  /** Une édition : son en-tête, son classement de soirée, ses matchs ; null si elle n'existe pas. */
  loadEdition(editionId: string): Promise<EditionPageData | null>;
  /**
   * Les inscrits à une édition, sans ordre garanti ; null tant que la base en
   * ligne n'a pas la vue (ADR 0054).
   */
  loadRegistrations(editionId: string): Promise<readonly RegisteredPlayer[] | null>;
  /** Le récap d'une publication : ce qu'elle a changé ; null s'il n'existe pas. */
  loadRecap(publicationId: string): Promise<RecapPageData | null>;
}
