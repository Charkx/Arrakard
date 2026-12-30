import { normalizeAlias } from './names.ts';

/** Les apostrophes et les tirets, quel que soit le clavier : ils valent une espace. */
const SEPARATORS = /['’‘ʼ`´\p{Dash}]/gu;

/**
 * Un nom tel que la recherche le compare. Plus large que `normalizeAlias`, qui dit à l'import si
 * deux graphies sont le même joueur : là, rapprocher trop confondrait deux personnes.
 */
export const searchKey = (name: string): string =>
  normalizeAlias(name.replace(SEPARATORS, ' ')).replaceAll('œ', 'oe').replaceAll('æ', 'ae');

/** Vrai si l'un de ces noms contient le texte cherché. */
export function matchesSearch(query: string, names: readonly string[]): boolean {
  const wanted = searchKey(query);
  return names.some((name) => searchKey(name).includes(wanted));
}
