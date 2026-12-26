import type { Newcomer, Riser } from '@arrakis/backend/domain';

/** Un joueur qui monte, avec son pseudo (vue `recap_risers_view`). */
export type NamedRiser = Riser & { readonly nickname: string };

/** Un nouveau, avec son pseudo (vue `recap_newcomers_view`). */
export type NamedNewcomer = Newcomer & { readonly nickname: string };

/** Un récap tel que le site l'affiche (vue `recap_view`), calculé par le serveur (ADR 0044). */
export interface RecapData {
  readonly publicationId: string;
  /** Instant ISO. */
  readonly publishedAt: string;
  readonly editionId: string;
  readonly editionName: string;
  readonly winnerTeam: string | null;
  readonly eventMvp: { readonly playerId: string; readonly nickname: string } | null;
  /** De la plus grosse hausse à la plus petite. */
  readonly risers: readonly NamedRiser[];
  readonly tierChangeCount: number;
  readonly newcomerCount: number;
  /**
   * De la meilleure première note à la plus basse (ADR 0070). Vide alors que `newcomerCount`
   * ne l'est pas : la base ne les connaît pas encore, on dit seulement combien ils sont.
   */
  readonly newcomers: readonly NamedNewcomer[];
  /** Tous les matchs de la publication ont été supprimés (ADR 0049). */
  readonly emptied: boolean;
}

/** La page d'un récap. */
export const recapPath = (publicationId: string): string => `/recap/${publicationId}`;

/** L'adresse d'un récap sur le site ouvert : le lien à partager. */
export const recapUrl = (publicationId: string): string =>
  window.location.origin + recapPath(publicationId);
