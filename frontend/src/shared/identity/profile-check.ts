import type { HasProfile } from './PlayerLink.tsx';

/** Dit si un joueur a une fiche ; dans le doute, non : son nom reste, sans lien. */
export const profileCheck =
  ({
    hiddenPlayerIds,
  }: {
    /** Les joueurs sans fiche ; null si leur lecture échoue. */
    readonly hiddenPlayerIds: ReadonlySet<string> | null;
  }): HasProfile =>
  (playerId) =>
    hiddenPlayerIds !== null && !hiddenPlayerIds.has(playerId);
