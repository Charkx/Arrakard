import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Les liens d'une navigation : leur texte et leur adresse. */
function linksOf(navigation: string) {
  return within(screen.getByRole('navigation', { name: navigation }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
}

describe('le pied de page', () => {
  it('reprend les liens des barres, puis « Comment ça marche », l’album et les notes de patch', () => {
    openSite('/leaderboard');

    expect(linksOf('Pied de page')).toEqual([
      ['Hub', '/'],
      ['Événements', '/events'],
      ['Joueurs', '/players'],
      ['Classement', '/leaderboard'],
      ['Comment ça marche', '/how-it-works'],
      ['Album de la saison', '/album'],
      ['Notes de patch', '/patch-notes'],
    ]);
  });

  it('mène aux sites d’Arrakis', () => {
    openSite('/leaderboard');

    expect(linksOf('Réseaux')).toEqual([
      ['Arrakis Esport', 'https://www.arrakis-esport.fr/'],
      ['Discord', 'https://discord.com/invite/arrakisesport'],
      ['Twitch', 'https://www.twitch.tv/arrakis_esport'],
    ]);
  });

  it('dit que les images de League of Legends sont à Riot Games', () => {
    openSite('/leaderboard');

    expect(
      within(screen.getByRole('contentinfo')).getByText(/using assets owned by Riot Games/),
    ).toBeDefined();
  });

  it('s’écrit en anglais pour un visiteur anglophone', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');

    openSite('/leaderboard');

    expect(linksOf('Footer')).toEqual([
      ['Hub', '/'],
      ['Events', '/events'],
      ['Players', '/players'],
      ['Leaderboard', '/leaderboard'],
      ['How it works', '/how-it-works'],
      ['Season album', '/album'],
      ['Patch notes', '/patch-notes'],
    ]);
  });
});
