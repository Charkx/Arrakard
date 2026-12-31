import { isLeague } from '../edition/status.ts';
import type { StoryEdition } from './story.ts';

/** Le chapitre (glossaire) d'une saison d'un joueur. */
export type SeasonChapter = 'titleYear' | 'beginnings' | 'ongoing' | 'anotherSeason';

/** Celui de toute sa carrière. */
export type CareerChapter = 'oneNight' | 'wholeCareer';

/** Le chapitre d'une saison : un titre gagné passe devant tout le reste. */
export function seasonChapter({
  hasTitle,
  isFirst,
  isActive,
}: {
  readonly hasTitle: boolean;
  /** Sa première saison jouée. */
  readonly isFirst: boolean;
  readonly isActive: boolean;
}): SeasonChapter {
  if (hasTitle) return 'titleYear';
  if (isFirst) return 'beginnings';
  return isActive ? 'ongoing' : 'anotherSeason';
}

/** Le chapitre d'une carrière, d'après ses éditions. Une ligue dure plusieurs soirées. */
export function careerChapter(
  editions: readonly Pick<StoryEdition, 'editionId' | 'editionType'>[],
): CareerChapter {
  const [first] = editions;
  const isOneNight =
    first !== undefined &&
    !isLeague(first.editionType) &&
    editions.every(({ editionId }) => editionId === first.editionId);
  return isOneNight ? 'oneNight' : 'wholeCareer';
}
