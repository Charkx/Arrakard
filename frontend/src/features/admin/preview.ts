import { changesTier, ratingChange, type PreviewRow } from '@arrakis/backend/domain';

/** Un joueur de l'aperçu, avec son pseudo. */
export type NamedPreviewRow = PreviewRow & { readonly nickname: string };

export interface EditionPlayer {
  readonly playerId: string;
  readonly nickname: string;
}

/** L'aperçu d'une publication, calculé par le serveur (ADR 0042), avec les pseudos. */
export interface NamedPreview {
  /** La version de l'édition que l'aperçu décrit : celle qu'on publie. */
  readonly version: number;
  readonly winnerTeam: string | null;
  /** Le pseudo du MVP que l'édition a déjà, ou null. */
  readonly eventMvpNickname: string | null;
  /** Les joueurs de l'édition, par pseudo : ceux qui peuvent en être le MVP. */
  readonly editionPlayers: readonly EditionPlayer[];
  readonly players: readonly NamedPreviewRow[];
}

/** Une publication faite, et ce qu'est devenue son annonce (ADR 0046). */
export interface PublicationResult {
  readonly publicationId: string;
  readonly announcement: 'sent' | 'failed' | 'not_configured';
}

/** Les joueurs qui auront une note : de la plus forte hausse à la plus forte baisse, puis les nouveaux. */
export function byRatingChange(players: readonly NamedPreviewRow[]): NamedPreviewRow[] {
  const order = (row: NamedPreviewRow) => ratingChange(row) ?? -Infinity;
  return players
    .filter((row) => row.ratingAfter !== null)
    .sort((a, b) =>
      order(a) === order(b) ? a.nickname.localeCompare(b.nickname, 'fr') : order(b) - order(a),
    );
}

/** Ceux qui changent de palier, dans le même ordre. */
export const tierChangesOf = (players: readonly NamedPreviewRow[]): NamedPreviewRow[] =>
  byRatingChange(players.filter(changesTier));
