import { teamKey } from '@arrakis/backend/domain';

/** Une équipe permanente : de quoi la reconnaître dans un match, et sa couleur si elle en a une. */
export interface TeamWithColor {
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly archived: boolean;
}

/** La couleur proposée à une équipe qui n'en a pas : celle de `--brand-violet-text`. */
export const SUGGESTED_TEAM_COLOR = '#a09aea';

/**
 * La couleur d'une équipe qu'un match nomme par son tag ou par son nom ; absente
 * si l'équipe n'en a pas, et son écu reste neutre. Un tag est unique, un nom non :
 * le tag passe d'abord, puis l'équipe de ce nom qui n'est pas archivée.
 */
export function teamColorOf(teams: readonly TeamWithColor[], team: string): string | undefined {
  const key = teamKey(team);
  const named = teams.filter(({ name }) => teamKey(name) === key);
  const found =
    teams.find(({ tag }) => teamKey(tag) === key) ??
    named.find(({ archived }) => !archived) ??
    named[0];
  return found?.color ?? undefined;
}
