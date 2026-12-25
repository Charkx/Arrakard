import { permanentTeam, type Division } from '@arrakis/backend/domain';

export { permanentTeam };

/** Une équipe permanente : de quoi la reconnaître dans un match, et sa couleur si elle en a une. */
export interface TeamWithColor {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly divisions: readonly Division[];
  readonly archived: boolean;
}

/** La couleur proposée à une équipe qui n'en a pas : celle de `--brand-violet-text`. */
export const SUGGESTED_TEAM_COLOR = '#a09aea';

/** Sa couleur ; absente si elle n'en a pas, et son écu reste neutre. */
export const teamColorOf = (teams: readonly TeamWithColor[], team: string): string | undefined =>
  permanentTeam(teams, team)?.color ?? undefined;
