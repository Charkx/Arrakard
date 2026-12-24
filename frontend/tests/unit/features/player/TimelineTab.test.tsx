import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerPageData, TimelineStepView } from '#src/features/player/player.ts';
import { aProfile, openSite } from '#support/render.tsx';
import { aStep } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const FIRST = aStep();
const UP = aStep({
  publicationId: 'pub-2',
  publishedAt: '2026-11-27T21:00:00.000Z',
  editionName: 'IH #2',
  ratingBefore: 72,
  rating: 81,
  tier: 'gold',
  games: 7,
});
const DOWN = aStep({
  publicationId: 'pub-3',
  publishedAt: '2026-12-04T21:00:00.000Z',
  editionName: 'IH #3',
  ratingBefore: 81,
  rating: 80,
  tier: 'gold',
  games: 9,
});

const openTimeline = async (
  timeline: readonly TimelineStepView[],
  data: Partial<PlayerPageData> = {},
) => {
  openSite('/player/p-lanterne?tab=timeline', {
    players: { 'p-lanterne': { profile: aProfile(), matches: [], timeline, ...data } },
  });
  return within(await screen.findByRole('tabpanel'));
};

describe('l’onglet Frise', () => {
  it('s’ouvre sur la dernière publication, avec sa variation, même à la baisse', async () => {
    const tab = await openTimeline([FIRST, UP, DOWN]);

    expect(tab.getAllByRole('button').map((step) => [step.textContent, step.ariaPressed])).toEqual([
      ['IH #1 · 20 nov.', 'false'],
      ['IH #2 · 27 nov.', 'false'],
      ['IH #3 · 4 déc.', 'true'],
    ]);
    expect(document.querySelector('.pp-step-head')?.textContent).toBe('80-1après IH #3 · 4 déc.');
  });

  it('montre la carte de l’étape choisie, et le palier qu’elle a changé', async () => {
    const tab = await openTimeline([FIRST, UP, DOWN]);
    fireEvent.click(tab.getByRole('button', { name: 'IH #2 · 27 nov.' }));

    expect(document.querySelector('.pp-step-head')?.textContent).toBe('81+9après IH #2 · 27 nov.');
    expect(document.querySelector('.pp-step-tier')?.textContent).toBe(
      'Changement de palier : Argent → Or',
    );
    expect(document.querySelector('.pp-timeline')?.textContent).toContain('7 parties');
  });

  it('se remonte aussi avec le curseur, qui dit l’étape et la note', async () => {
    const tab = await openTimeline([FIRST, UP]);
    const slider = tab.getByRole('slider', { name: 'Glisse pour remonter le temps' });
    fireEvent.change(slider, { target: { value: '0' } });

    expect(slider.getAttribute('aria-valuetext')).toBe('IH #1 · 20 nov. : 72');
    expect(tab.getByText(/la carte de Lanterne est créée à 72/)).toBeDefined();
  });

  it('avec une seule étape, montre la carte sans curseur ni bouton', async () => {
    const tab = await openTimeline([FIRST]);

    expect(tab.getByText(/la carte de Lanterne est créée à 72/)).toBeDefined();
    expect(tab.queryByRole('slider')).toBeNull();
    expect(tab.queryByRole('button')).toBeNull();
  });

  it('dit qu’une publication n’a rien changé', async () => {
    const tab = await openTimeline([FIRST, aStep({ ...UP, rating: 72, tier: 'silver' })]);

    expect(tab.getByText('Note inchangée.')).toBeDefined();
  });

  it('sans étape, dit que le joueur n’a pas encore joué', async () => {
    const tab = await openTimeline([], { profile: aProfile({ season: null }) });

    expect(tab.getByText(/Pas encore de partie/)).toBeDefined();
  });

  it('numérote les étapes d’une même édition publiées le même jour', async () => {
    const tab = await openTimeline([
      FIRST,
      aStep({ publicationId: 'pub-2', publishedAt: '2026-11-20T21:00:01.000Z' }),
      DOWN,
    ]);

    expect(tab.getAllByRole('button').map((step) => step.textContent)).toEqual([
      'IH #1 · 20 nov. (1)',
      'IH #1 · 20 nov. (2)',
      'IH #3 · 4 déc.',
    ]);
  });

  it('ne paraît pas pour un joueur noté dont la frise n’est pas encore calculée', async () => {
    openSite('/player/p-lanterne?tab=timeline', {
      players: { 'p-lanterne': { profile: aProfile(), matches: [], timeline: [] } },
    });

    expect(await screen.findByRole('tab', { name: 'Note', selected: true })).toBeDefined();
    expect(screen.queryByRole('tab', { name: 'Frise' })).toBeNull();
  });

  it('ne paraît pas tant que la frise n’a pas pu être lue', async () => {
    openSite('/player/p-lanterne?tab=timeline', {
      players: { 'p-lanterne': { profile: aProfile(), matches: [] } },
    });

    expect(await screen.findByRole('tab', { name: 'Note', selected: true })).toBeDefined();
    expect(screen.queryByRole('tab', { name: 'Frise' })).toBeNull();
  });
});
