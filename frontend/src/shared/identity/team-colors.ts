import { teamKey } from '@arrakis/backend/domain';

/** Une équipe qui a une couleur : de quoi la reconnaître dans un match, et sa couleur. */
export interface ColoredTeam {
  readonly tag: string;
  readonly name: string;
  readonly color: string;
}

/**
 * La couleur d'une équipe qu'un match nomme par son tag ou par son nom ; absente
 * si l'équipe n'en a pas, et son écu reste neutre.
 */
export function colorOf(teams: readonly ColoredTeam[], team: string): string | undefined {
  const key = teamKey(team);
  return teams.find(({ tag, name }) => teamKey(tag) === key || teamKey(name) === key)?.color;
}
