import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';
import { aStep } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');

const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: [],
  seasons: [
    { seasonId: 's-3', name: 'Saison 3', rating },
    { seasonId: 's-1', name: 'Saison 1', rating: { ...rating, rating: 71 } },
  ],
  timeline: [
    aStep({ seasonId: 's-1' }),
    aStep({ publicationId: 'pub-2' }),
    aStep({ publicationId: 'pub-3' }),
  ],
  ...overrides,
});
const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const titles = (name: string) =>
  within(screen.getByRole('region', { name }))
    .getAllByRole('heading')
    .map((title) => [title.tagName, title.textContent]);

describe('la section « Sa note »', () => {
  it('va, dans la carrière, d’une saison à l’autre', async () => {
    await open();

    expect(titles('Sa note, saison après saison')).toEqual([
      ['H2', 'Sa note, saison après saison'],
      ['H3', 'D’où viennent ses 80 points'],
      ['H3', 'Sa progression'],
      ['H3', 'Ses records'],
    ]);
  });

  it('sous une saison, parle de cette saison ; un seul point ne fait pas de courbe', async () => {
    await open('?season=s-1');

    expect(titles('Sa note')).toEqual([
      ['H2', 'Sa note'],
      ['H3', 'D’où viennent ses 71 points'],
      ['H3', 'Où se situe Lanterne'],
    ]);
  });

  it('sur téléphone, montre le bloc choisi et le dit', async () => {
    await open();
    const buttons = within(screen.getByRole('group', { name: 'Sa note, saison après saison' }));
    const pressed = () =>
      buttons.getAllByRole('button').map((button) => [button.textContent, button.ariaPressed]);
    const shown = () => document.querySelector('.pp-deck > .is-shown h3')?.textContent;
    expect(pressed()).toEqual([
      ['Le calcul', 'true'],
      ['Progression', 'false'],
      ['Records', 'false'],
    ]);

    fireEvent.click(buttons.getByRole('button', { name: 'Records' }));

    expect(shown()).toBe('Ses records');
    expect(pressed()[2]).toEqual(['Records', 'true']);

    // Une saison n'a pas de records : le premier bloc revient.
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Saisons' })).getByRole('link', {
        name: 'Saison 1',
      }),
    );
    expect(shown()).toBe('D’où viennent ses 71 points');
  });

  it.each([
    ['sans partie dans la saison', {}, /^Pas encore de partie cette saison/],
    ['entre deux saisons', { seasonId: null, seasonName: null }, 'Aucune saison en cours'],
  ])('ne montre ni chiffre ni bloc à un joueur %s', async (_case, profile, message) => {
    await open('', { profile: aProfile({ season: null, ...profile }), matches: [] });

    const section = screen.getByRole('region', { name: 'Sa note' });
    expect(within(section).getByText(message)).toBeDefined();
    expect(section.querySelector('.pp-deck')).toBeNull();
  });

  it.each([
    ['pendant une saison', {}],
    ['entre deux saisons', { seasonId: null, seasonName: null }],
  ])('dit pourquoi un joueur vu seulement hors saison n’a pas de note, %s', async (_c, profile) => {
    const matches = [aMatch({ seasonId: null })];
    await open('', { profile: aProfile({ season: null, ...profile }), matches });

    const section = within(screen.getByRole('region', { name: 'Sa note' }));
    expect(section.getByText(/^Seules les parties de saison donnent une note/)).toBeDefined();
    expect(section.queryByText(/Pas encore de partie|Aucune saison/)).toBeNull();
  });
});
