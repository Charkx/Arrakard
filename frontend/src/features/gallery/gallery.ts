import {
  matchesSearch,
  rankLeaderboard,
  type LeaderboardPlayer,
  type Role,
} from '@arrakis/backend/domain';
import type { Language } from '../../shared/i18n/dictionary.ts';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';

/** Un joueur de la galerie : sa carte, son équipe et ses graphies connues. */
export interface GalleryPlayer extends LeaderboardPlayer, ShownCard {
  readonly teamTag: string | null;
  readonly aliases: readonly string[];
}

/** Une saison, et les joueurs dont c'est la dernière. */
export interface GallerySeason {
  readonly seasonId: string;
  readonly name: string;
  readonly closed: boolean;
  readonly players: readonly GalleryPlayer[];
}

export interface GalleryData {
  /** De la plus récente à la plus ancienne ; aucune ne va sans joueur. */
  readonly seasons: readonly GallerySeason[];
  /** Les équipes permanentes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
}

/** La saison la plus récente à avoir des joueurs, close ou non, ou toutes les autres. */
export const GALLERY_PERIODS = ['latest', 'past'] as const;
export type GalleryPeriod = (typeof GALLERY_PERIODS)[number];

export interface GalleryOptions {
  readonly search?: string;
  readonly role?: Role | undefined;
  readonly period?: GalleryPeriod | undefined;
}

export interface GalleryGroup extends GallerySeason {
  readonly period: GalleryPeriod;
}

/** Les cartes à montrer, par saison ; dans chacune, dans l'ordre du classement. */
export function galleryGroups(
  seasons: readonly GallerySeason[],
  { search = '', role, period }: GalleryOptions = {},
): readonly GalleryGroup[] {
  return seasons
    .map((season, index): GalleryGroup => {
      const found = season.players.filter(({ nickname, aliases }) =>
        matchesSearch(search, [nickname, ...aliases]),
      );
      const byId = new Map(found.map((player) => [player.playerId, player]));
      const ranked = rankLeaderboard(found, { minGames: 0, ...(role !== undefined && { role }) });
      return {
        ...season,
        period: index === 0 ? 'latest' : 'past',
        players: ranked.flatMap(({ playerId }) => byId.get(playerId) ?? []),
      };
    })
    .filter(
      (group) => group.players.length > 0 && (period === undefined || group.period === period),
    );
}

/** « Saison 2 » devient « saison 2 » dans une phrase ; un nom libre reste comme l'admin l'a écrit. */
export const seasonInSentence = (name: string, language: Language): string =>
  language === 'fr' ? name.replace(/^Saison (?=\d)/, 'saison ') : name;
