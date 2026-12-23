import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openSite } from '#support/render.tsx';

let language = 'fr-FR';

beforeEach(() => {
  language = 'fr-FR';
  vi.spyOn(navigator, 'language', 'get').mockImplementation(() => language);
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

/** Le lien que cette navigation donne comme actif, et ce qu'elle en dit. */
function activeLinkOf(navigation: string) {
  return within(screen.getByRole('navigation', { name: navigation }))
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => [link.textContent, link.getAttribute('aria-current')]);
}

const PAGES = [
  ['Joueurs', '/players'],
  ['Classement', '/leaderboard'],
];

describe.each(['Navigation principale', 'Navigation mobile'])('la barre « %s »', (bar) => {
  it('mène aux pages qui existent', () => {
    openSite('/leaderboard');

    expect(linksOf(bar)).toEqual(PAGES);
  });

  it('signale la page ouverte', () => {
    openSite('/players');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'page']]);
  });

  it('range la page d’un joueur sous Joueurs', () => {
    openSite('/player/p-lanterne');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'true']]);
  });

  it('ne signale rien sur une page hors de ses liens', () => {
    openSite('/how-it-works');

    expect(activeLinkOf(bar)).toEqual([]);
  });
});

describe('le pied de page', () => {
  it('reprend les liens des barres et « Comment ça marche »', () => {
    openSite('/leaderboard');

    expect(linksOf('Pied de page')).toEqual([...PAGES, ['Comment ça marche', '/how-it-works']]);
  });

  it('mène aux sites d’Arrakis', () => {
    openSite('/leaderboard');

    expect(linksOf('Réseaux')).toEqual([
      ['Arrakis Esport', 'https://www.arrakis-esport.fr/'],
      ['Discord', 'https://discord.com/invite/arrakisesport'],
      ['Twitch', 'https://www.twitch.tv/arrakis_esport'],
    ]);
  });

  it('s’écrit en anglais pour un visiteur anglophone', () => {
    language = 'en-GB';

    openSite('/leaderboard');

    expect(linksOf('Footer')).toEqual([
      ['Players', '/players'],
      ['Leaderboard', '/leaderboard'],
      ['How it works', '/how-it-works'],
    ]);
  });
});
