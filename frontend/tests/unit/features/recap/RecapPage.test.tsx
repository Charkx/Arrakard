import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecapData } from '#src/shared/recap/recap.ts';
import { aRecap, openSite } from '#support/render.tsx';
import { newcomersNamed } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const TWO_RISERS = [
  ...aRecap().risers,
  {
    playerId: 'p-misaine',
    nickname: 'Misaine',
    ratingBefore: 73,
    ratingAfter: 75,
    tier: 'silver' as const,
    tierUp: false,
  },
];

const open = (recap: RecapData = aRecap({ risers: TWO_RISERS })) =>
  openSite('/recap/r-1', { recaps: { 'r-1': recap } });

describe('la page d’un récap', () => {
  it('dit quelle édition, quand, son vainqueur et son MVP', async () => {
    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'ArrakIn House #5' })).toBeTruthy();
    // 22 h 30 UTC : encore le 21 novembre à Paris.
    expect(screen.getByText('Récap · 21 novembre 2026')).toBeTruthy();
    expect(screen.getByText('Demacia')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Lanterne' }).getAttribute('href')).toBe(
      '/player/p-lanterne',
    );
    expect(screen.getByRole('link', { name: 'Détails' }).getAttribute('href')).toBe('/event/e-1');
  });

  it('liste qui monte, avec le palier et la hausse, et signale un nouveau palier', async () => {
    open();

    const list = await screen.findByRole('list', { name: 'Qui monte' });
    const [first, second] = within(list).getAllByRole('listitem');

    expect(first?.textContent).toContain('Hauban');
    expect(first?.textContent).toContain('Or');
    expect(first?.textContent).toContain('+14');
    expect(first?.textContent).toContain('Nouveau palier');
    expect(second?.textContent).toContain('+2');
    expect(second?.textContent).not.toContain('Nouveau palier');
  });

  it('résume les changements de palier et les premières notes, au singulier comme au pluriel', async () => {
    open(aRecap({ tierChangeCount: 1, newcomerCount: 4 }));

    expect(await screen.findByText('1 joueur change de palier.')).toBeTruthy();
    expect(screen.getByText('4 joueurs reçoivent leur première note de la saison.')).toBeTruthy();
  });

  it('nomme chaque nouveau, avec son palier, sa première note et un lien vers sa fiche', async () => {
    const nicknames = Array.from({ length: 24 }, (_, i) => `Mousse-${String(i + 1)}`);
    open(aRecap({ newcomerCount: 24, newcomers: newcomersNamed(...nicknames) }));

    const list = await screen.findByRole('list', { name: 'Première note de la saison' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(nicknames);
    expect(links[0]?.getAttribute('href')).toBe('/player/p-mousse-1');
    const [first] = within(list).getAllByRole('listitem');
    expect(first?.textContent).toContain('Argent');
    expect(first?.textContent).toContain('74');
    expect(first?.textContent).not.toContain('+');
    expect(screen.queryByText(/reçoivent leur première note/)).toBeNull();
  });

  it('sans nouveau, n’a ni titre ni liste pour eux', async () => {
    open(aRecap({ newcomerCount: 0, newcomers: [] }));

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Première note de la saison')).toBeNull();
    expect(screen.getAllByRole('list', { name: /./ })).toHaveLength(1);
  });

  it('sans vainqueur ni MVP, n’en parle pas', async () => {
    open(aRecap({ winnerTeam: null, eventMvp: null }));

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Vainqueur')).toBeNull();
    expect(screen.queryByText('MVP')).toBeNull();
  });

  it('une publication qui ne change aucune note le dit', async () => {
    open(aRecap({ winnerTeam: null, eventMvp: null, risers: [], tierChangeCount: 0 }));

    expect(await screen.findByText('Aucune note ne monte avec ces résultats.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Qui monte' })).toBeNull();
  });

  it('dit que les matchs de la publication ont été retirés (ADR 0049)', async () => {
    open(
      aRecap({ winnerTeam: null, eventMvp: null, risers: [], tierChangeCount: 0, emptied: true }),
    );

    expect(
      await screen.findByText('Les matchs de cette publication ont été retirés.'),
    ).toBeTruthy();
    expect(screen.queryByText('Aucune note ne monte avec ces résultats.')).toBeNull();
  });

  it('se lit en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open();

    expect(await screen.findByText('Recap · 21 November 2026')).toBeTruthy();
    expect(screen.getByText('3 players change tier.')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Going up' })).toBeTruthy();
  });

  it('un lien inconnu le dit, et mène au classement', async () => {
    openSite('/recap/inconnu');

    expect(await screen.findByRole('heading', { name: 'Récap introuvable' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '← Aller au classement' }).getAttribute('href')).toBe(
      '/leaderboard',
    );
  });

  it('une base injoignable donne une erreur, pas une page vide', async () => {
    openSite('/recap/r-1', { recaps: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('récap');
  });
});
