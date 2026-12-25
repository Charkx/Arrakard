import type { SheetTeam } from '@arrakis/backend/domain';
import { championName } from '../../shared/champions.ts';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';

/** Une équipe de la fiche : son identité, et ce que le domaine en lit. */
export interface SheetPageTeam extends SheetTeam {
  readonly team: TeamWithColor;
}

/** L'équipe A, puis l'équipe B. */
export type SheetTeams = readonly [TeamWithColor, TeamWithColor];

/** Les graphies d'un même champion ramenées à une seule : la fiche les compte ensemble. */
export const withChampionNames = (team: SheetPageTeam): SheetPageTeam => ({
  ...team,
  starters: team.starters.map((starter) => ({
    ...starter,
    performances: starter.performances.map((performance) => ({
      ...performance,
      champion: championName(performance.champion),
    })),
  })),
});

export interface CommentatorSheetData {
  readonly edition: { readonly editionId: string; readonly name: string };
  /** La journée du match à venir de cette affiche ; null sans lui, ou s'il y en a plusieurs. */
  readonly matchday: number | null;
  /** L'équipe A, puis l'équipe B, dans l'ordre de l'adresse. */
  readonly teams: readonly [SheetPageTeam, SheetPageTeam];
  /** La lecture des notes a échoué : on ne sait pas qui en a une. */
  readonly cardsUnread: boolean;
  /** Celle des matchs des équipes a échoué : on ne sait pas si elles se sont affrontées. */
  readonly matchesUnread: boolean;
}
