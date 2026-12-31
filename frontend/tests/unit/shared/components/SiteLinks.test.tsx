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

/** Le lien que cette navigation donne comme actif, et ce qu'elle en dit. */
function activeLinkOf(navigation: string) {
  return within(screen.getByRole('navigation', { name: navigation }))
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => [link.textContent, link.getAttribute('aria-current')]);
}

const PAGES = [
  ['Hub', '/'],
  ['Événements', '/events'],
  ['Joueurs', '/players'],
  ['Saisons', '/seasons'],
];

describe.each(['Navigation principale', 'Navigation mobile'])('la barre « %s »', (bar) => {
  it('mène aux pages qui existent', () => {
    openSite('/seasons');

    expect(linksOf(bar)).toEqual(PAGES);
  });

  it('signale l’accueil, et lui seul', () => {
    openSite('/');

    expect(activeLinkOf(bar)).toEqual([['Hub', 'page']]);
  });

  it('signale la page ouverte', () => {
    openSite('/players');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'page']]);
  });

  it('signale la page ouverte par une adresse avec une barre finale', () => {
    openSite('/players/');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'page']]);
  });

  it('range la page d’un joueur sous Joueurs', () => {
    openSite('/player/p-lanterne');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'true']]);
  });

  it('range la comparaison de deux joueurs sous Joueurs', () => {
    openSite('/compare');

    expect(activeLinkOf(bar)).toEqual([['Joueurs', 'true']]);
  });

  it('range la page d’une édition sous Événements', () => {
    openSite('/event/e-1');

    expect(activeLinkOf(bar)).toEqual([['Événements', 'true']]);
  });

  it('range une page rangée sous une édition sous Événements', () => {
    openSite('/event/e-1/sheet/t-1/t-2');

    expect(activeLinkOf(bar)).toEqual([['Événements', 'true']]);
  });

  it('range la page d’une saison sous Saisons', () => {
    openSite('/seasons/s-2');

    expect(activeLinkOf(bar)).toEqual([['Saisons', 'true']]);
  });

  it('ne signale rien sur une page hors de ses liens', () => {
    openSite('/how-it-works');

    expect(activeLinkOf(bar)).toEqual([]);
  });
});
