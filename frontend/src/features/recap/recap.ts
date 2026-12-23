import type { Tier } from '@arrakis/backend/domain';

/** Un joueur qui monte (vue `recap_risers_view`). */
export interface RecapRiser {
  readonly playerId: string;
  readonly nickname: string;
  readonly ratingBefore: number;
  readonly ratingAfter: number;
  /** Son palier après la publication. */
  readonly tier: Tier;
  /** Il vient de gagner ce palier. */
  readonly tierUp: boolean;
}

/** Ce que lit la page d'un récap (vue `recap_view`), calculé par le serveur (ADR 0044). */
export interface RecapPageData {
  readonly publicationId: string;
  /** Instant ISO. */
  readonly publishedAt: string;
  readonly editionId: string;
  readonly editionName: string;
  readonly winnerTeam: string | null;
  readonly mvp: { readonly playerId: string; readonly nickname: string } | null;
  /** De la plus grosse hausse à la plus petite. */
  readonly risers: readonly RecapRiser[];
  readonly tierChangeCount: number;
  readonly newcomerCount: number;
}
