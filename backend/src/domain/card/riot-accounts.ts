/** Un compte League of Legends d'un joueur (glossaire). Seul le principal est public. */
export interface RiotAccount {
  /** `Nom#TAG`. */
  readonly riotId: string;
  readonly main: boolean;
}

/** Le nombre de comptes qu'un joueur peut déclarer. */
export const MAX_RIOT_ACCOUNTS = 10;

/** Ce qui ne va pas dans une liste de comptes Riot. */
export type RiotAccountsProblem = 'malformed' | 'duplicate' | 'severalMains' | 'tooMany';

/**
 * Un nom de 3 à 16 caractères, un dièse, un tag de 3 à 5 lettres ou chiffres : la
 * règle de Riot. Ni caractère invisible, ni adresse, ni espace au bord du nom.
 */
const RIOT_ID = /^(?! )[^#/\\:<>\p{C}\p{Zl}\p{Zp}]{3,16}(?<! )#[\p{L}\p{N}]{3,5}$/u;

export const isRiotId = (value: string): boolean => RIOT_ID.test(value);

/** Majuscules et minuscules ne distinguent pas deux comptes. */
export const sameRiotId = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Le premier problème de la liste, ou null. Une liste sans compte principal est permise. */
export function riotAccountsProblem(accounts: readonly RiotAccount[]): RiotAccountsProblem | null {
  if (accounts.length > MAX_RIOT_ACCOUNTS) return 'tooMany';
  if (!accounts.every((a) => isRiotId(a.riotId))) return 'malformed';
  if (accounts.some((a, i) => accounts.slice(0, i).some((b) => sameRiotId(a.riotId, b.riotId)))) {
    return 'duplicate';
  }
  return accounts.filter((a) => a.main).length > 1 ? 'severalMains' : null;
}
