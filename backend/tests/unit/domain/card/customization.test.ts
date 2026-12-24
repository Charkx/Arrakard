import { describe, expect, it } from 'vitest';
import { shownCustomization, tierAllows } from '#domain/index.ts';
import { aCareer } from '#support/domain/career.ts';

/** Un parcours qui débloque « regular », avec cette note de saison. */
const ratedAt = (rating: number) =>
  aCareer({
    games: 10,
    deaths: 100,
    seasonRating: { rating, impact: 0, consistency: 0, clutch: 0 },
  });

describe('ce que chaque palier permet', () => {
  it.each([
    [null, false, false],
    ['bronze', false, false],
    ['silver', true, false],
    ['gold', true, false],
    ['elite', true, true],
  ] as const)('au palier %s : titre %s, fond %s', (tier, title, background) => {
    expect(tierAllows(tier, 'title')).toBe(title);
    expect(tierAllows(tier, 'background')).toBe(background);
  });
});

describe('la personnalisation affichée', () => {
  const choices = { title: 'regular', background: 'desert' };

  it('montre à un joueur Élite son titre et son fond', () => {
    expect(shownCustomization(choices, ratedAt(90))).toEqual(choices);
  });

  it.each([
    ['Or, le fond attend', 89, { title: 'regular', background: null }],
    ['Bronze, tout attend', 69, { title: null, background: null }],
  ])('redescendu au palier %s', (_case, rating, shown) => {
    expect(shownCustomization(choices, ratedAt(rating))).toEqual(shown);
  });

  it('cache un titre dont la condition n’est plus remplie', () => {
    expect(shownCustomization({ ...choices, title: 'veteran' }, ratedAt(90)).title).toBeNull();
  });

  it('sans note dans la saison active, ne montre rien', () => {
    const career = { ...ratedAt(90), seasonRating: null };

    expect(shownCustomization(choices, career)).toEqual({ title: null, background: null });
  });

  it.each([
    ['un titre lié aux badges de la v1', { title: 'overlord', background: null }],
    ['un texte libre de la v1', { title: 'Le Vent', background: null }],
    ['le fond par défaut de la v1', { title: null, background: 'default' }],
    ['aucun choix', { title: null, background: null }],
  ])('ne montre pas %s', (_case, stored) => {
    expect(shownCustomization(stored, ratedAt(95))).toEqual({ title: null, background: null });
  });
});
