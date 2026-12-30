import { compareStrings } from '../projection/played.ts';

/** De quoi placer une édition dans le temps. */
interface DatedEdition {
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
}

/**
 * L'édition la plus récente d'abord. Le même jour, le plus grand identifiant : c'est l'inverse exact
 * de l'ordre des éditions dans les calculs (`editionsInOrder`).
 */
export const compareLatestEditionFirst = (a: DatedEdition, b: DatedEdition): number =>
  compareStrings(b.editionDate, a.editionDate) || compareStrings(b.editionId, a.editionId);
