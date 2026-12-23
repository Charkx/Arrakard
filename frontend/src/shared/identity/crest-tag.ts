/** Un tag d'équipe (glossaire) : 2 à 4 majuscules ; un chiffre y est toléré. */
const TEAM_TAG = /^[\p{Lu}\p{N}]{2,4}$/u;

/** Ce que porte l'écu d'une équipe : son tag, sinon les trois premières lettres de son nom. */
export function crestTagOf(team: string): string {
  if (TEAM_TAG.test(team)) return team;
  return team
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 3)
    .toUpperCase();
}
