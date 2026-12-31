import { isLeague } from '../edition/status.ts';
import type { StoryEdition } from './story.ts';

/** Le chapitre (glossaire) d'une saison d'un joueur. */
export type SeasonChapter = 'titleYear' | 'beginnings' | 'ongoing' | 'anotherSeason';

/** Celui de toute sa carrière. */
export type CareerChapter = 'singleEdition' | 'wholeCareer';

/** Le chapitre d'une saison : un titre gagné passe devant tout le reste. */
export function seasonChapter({
  hasTitle,
  isFirst,
  isActive,
}: {
  readonly hasTitle: boolean;
  /** Celle de son tout premier match : un match hors saison peut l'avoir précédée. */
  readonly isFirst: boolean;
  readonly isActive: boolean;
}): SeasonChapter {
  if (hasTitle) return 'titleYear';
  if (isFirst) return 'beginnings';
  return isActive ? 'ongoing' : 'anotherSeason';
}

/**
 * Le chapitre d'une carrière, d'après ses éditions. Une ligue dure plusieurs soirées. Undefined si on
 * ne les connaît pas toutes : rien ne dit alors qu'il n'est venu qu'une fois.
 */
export function careerChapter(
  editions: readonly Pick<StoryEdition, 'editionId' | 'editionType'>[] | undefined,
): CareerChapter {
  const first = editions?.[0];
  const isSingle =
    first !== undefined &&
    !isLeague(first.editionType) &&
    editions?.every(({ editionId }) => editionId === first.editionId);
  return isSingle ? 'singleEdition' : 'wholeCareer';
}
