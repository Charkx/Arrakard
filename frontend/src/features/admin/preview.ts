import type { PreviewRow } from '@arrakis/backend/domain';

/** Un joueur de l'aperçu, avec son pseudo. */
export type NamedPreviewRow = PreviewRow & { readonly nickname: string };

/** L'aperçu d'une publication, calculé par le serveur (ADR 0042), avec les pseudos. */
export interface NamedPreview {
  /** La version de l'édition que l'aperçu décrit : celle qu'on publie. */
  readonly version: number;
  readonly winnerTeam: string | null;
  /** Le pseudo du MVP de soirée, ou null. */
  readonly eventMvp: string | null;
  readonly players: readonly NamedPreviewRow[];
}

/** Une publication faite, et ce qu'est devenue son annonce (ADR 0046). */
export interface PublicationResult {
  readonly publicationId: string;
  readonly announcement: 'sent' | 'failed' | 'not_configured';
}

/** De combien la note bouge ; null pour un nouveau, qui n'avait pas de note. */
export const variationOf = ({ ratingBefore, ratingAfter }: PreviewRow): number | null =>
  ratingBefore === null || ratingAfter === null ? null : ratingAfter - ratingBefore;

/** Les joueurs qui auront une note : de la plus forte hausse à la plus forte baisse, puis les nouveaux. */
export function withRating(players: readonly NamedPreviewRow[]): NamedPreviewRow[] {
  const order = (row: NamedPreviewRow) => variationOf(row) ?? -Infinity;
  return players
    .filter((row) => row.ratingAfter !== null)
    .sort((a, b) =>
      order(a) === order(b) ? a.nickname.localeCompare(b.nickname, 'fr') : order(b) - order(a),
    );
}

/** Ceux qui changent de palier, à la hausse ou à la baisse. Un nouveau n'en change pas (glossaire). */
export const tierChangesOf = (players: readonly NamedPreviewRow[]): NamedPreviewRow[] =>
  players.filter((row) => variationOf(row) !== null && row.tierBefore !== row.tierAfter);
