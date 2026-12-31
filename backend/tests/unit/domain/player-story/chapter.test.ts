import { describe, expect, it } from 'vitest';
import { careerChapter, seasonChapter } from '#domain/player-story/chapter.ts';

const SEASON = { hasTitle: false, isFirst: false, isActive: false };

describe('le chapitre d’une saison', () => {
  it.each([
    ['celle d’un titre', { hasTitle: true, isFirst: true, isActive: true }, 'titleYear'],
    ['sa première', { isFirst: true, isActive: true }, 'beginnings'],
    ['celle en cours', { isActive: true }, 'ongoing'],
    ['une autre', {}, 'anotherSeason'],
  ] as const)('%s', (_case, season, expected) => {
    expect(seasonChapter({ ...SEASON, ...season })).toBe(expected);
  });
});

describe('le chapitre d’une carrière', () => {
  const night = { editionId: 'ih', editionType: 'inhouse' } as const;

  it('est une soirée pour qui n’est venu qu’une fois, même pour plusieurs parties', () => {
    expect(careerChapter([night, night])).toBe('singleEdition');
  });

  it('est toute son histoire dès le deuxième événement', () => {
    expect(careerChapter([night, { ...night, editionId: 'ih-2' }])).toBe('wholeCareer');
  });

  it('n’est pas une soirée pour une ligue, qui en dure plusieurs', () => {
    expect(careerChapter([{ editionId: 'ligue', editionType: 'league_div1' }])).toBe('wholeCareer');
  });

  it('n’invente pas de soirée sans aucun événement, ni sans les connaître tous', () => {
    expect(careerChapter([])).toBe('wholeCareer');
    expect(careerChapter(undefined)).toBe('wholeCareer');
  });
});
