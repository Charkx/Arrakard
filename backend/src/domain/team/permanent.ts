import { teamKey } from '../match/entry.ts';

/** De quoi reconnaître une équipe permanente dans un match. */
export interface NamedPermanentTeam {
  readonly tag: string;
  readonly name: string;
  readonly archived: boolean;
}

/**
 * L'équipe permanente qu'un match nomme par son tag ou par son nom. Un tag est unique, un nom non :
 * le tag passe d'abord, puis l'équipe de ce nom qui n'est pas archivée.
 */
export function permanentTeam<T extends NamedPermanentTeam>(
  teams: readonly T[],
  team: string,
): T | undefined {
  const key = teamKey(team);
  const named = teams.filter(({ name }) => teamKey(name) === key);
  return (
    teams.find(({ tag }) => teamKey(tag) === key) ??
    named.find(({ archived }) => !archived) ??
    named[0]
  );
}

/**
 * Le tag de l'équipe permanente que ce texte désigne, sinon le texte. Le tag est unique : une équipe
 * écrite par son nom puis par son tag reste la même.
 */
export const tagOrText = (teams: readonly NamedPermanentTeam[], text: string): string =>
  permanentTeam(teams, text)?.tag ?? text;
