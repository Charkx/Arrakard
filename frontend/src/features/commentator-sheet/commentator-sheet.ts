import type { SheetTeam } from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';

/** Une équipe de la fiche : son identité, et ce que le domaine en lit. */
export interface SheetPageTeam extends SheetTeam {
  readonly team: TeamWithColor;
}

export interface CommentatorSheetData {
  readonly edition: { readonly editionId: string; readonly name: string };
  /** L'équipe A, puis l'équipe B, dans l'ordre de l'adresse. */
  readonly teams: readonly [SheetPageTeam, SheetPageTeam];
  /** La lecture des notes a échoué : on ne sait pas qui en a une. */
  readonly cardsUnread: boolean;
  /** Celle des matchs des équipes a échoué : on ne sait pas si elles se sont affrontées. */
  readonly matchesUnread: boolean;
}
