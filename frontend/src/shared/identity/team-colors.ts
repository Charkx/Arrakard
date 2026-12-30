import { permanentTeam, type Division } from '@arrakis/backend/domain';
import { crestTagOf } from './crest-tag.ts';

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

/** L'équipe que montre une carte : son écu et son nom. Sans `id`, ce n'est pas une équipe permanente connue. */
export type CardTeam = Pick<TeamWithColor, 'tag' | 'name' | 'color'> & {
  readonly id?: string | undefined;
};

/**
 * L'équipe d'une carte, d'après son tag ou son nom ; null pour un joueur sans équipe. Une équipe
 * qu'on ne retrouve pas (lecture en échec, équipe d'un soir) garde ce texte et un écu neutre.
 */
export function cardTeam(teams: readonly TeamWithColor[], team: string | null): CardTeam | null {
  if (team === null) return null;
  return permanentTeam(teams, team) ?? { tag: crestTagOf(team), name: team, color: null };
}
