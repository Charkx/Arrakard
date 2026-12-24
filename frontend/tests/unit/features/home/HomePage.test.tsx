import type { DesiredRole } from '@arrakis/backend/domain';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { returnPath } from '#src/data/discord-return.ts';
import type { HomeEdition } from '#src/features/home/home.ts';
import { aHeader, anEntry, NOBODY, openSite, type SiteData } from '#support/render.tsx';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T21:40:00Z') });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const INHOUSE = aHeader({ editionId: 'e-ih', name: 'ArrakIn House #6', date: '2026-12-20' });
const TOURNAMENT = aHeader({
  editionId: 'e-noel',
  name: 'Tournoi de Noël',
  type: 'tournament',
  date: '2026-12-20',
  subtitle: 'Édition spéciale fêtes',
  streamed: true,
});

const openHome = (home: SiteData['home'], site: SiteData = {}) =>
  openSite('/', { ...site, home: home ?? {} });
const openWith = (...editions: HomeEdition[]) => openHome({ editions });

/** Les liens de cette zone : leur texte et leur adresse. */
const linksIn = (zone: HTMLElement) =>
  within(zone)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
const nextEdition = (name: string) => screen.findByRole('region', { name });
const agenda = () => screen.findByRole('region', { name: 'Agenda' });

describe('l’accueil', () => {
  it('s’ouvre à la racine', async () => {
    openHome({});

    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Accueil');
    expect(screen.getByTestId('address').textContent).toBe('/');
  });

  it('dit que ses données n’ont pas pu être chargées', async () => {
    openHome('fails');

    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être chargé');
  });
});

describe('le prochain événement', () => {
  it('donne son nom, son sous-titre, sa date, sa diffusion et les jours restants', async () => {
    openWith(TOURNAMENT);

    const zone = await nextEdition('Tournoi de Noël');
    expect([...zone.querySelectorAll('p')].map((line) => line.textContent)).toEqual([
      'Prochain événement · dimanche 20 décembre',
      'Édition spéciale fêtes · Diffusé sur Twitch',
      'Dans 5 jours',
    ]);
  });

  it('écrit l’année d’une édition qui n’est pas de cette année', async () => {
    openWith(aHeader({ name: 'LAN', type: 'lan', date: '2027-02-13' }));

    expect((await nextEdition('LAN')).textContent).toContain('samedi 13 février 2027');
  });

  it('mène à la page de l’édition et à tous les événements', async () => {
    openWith(TOURNAMENT);

    expect(linksIn(await nextEdition('Tournoi de Noël'))).toEqual([
      ['Tournoi de Noël', '/event/e-noel'],
      ['Voir l’événement', '/event/e-noel'],
      ['Tous les événements', '/events'],
    ]);
  });

  it('ne propose pas de s’inscrire à une édition qui n’est pas une In House', async () => {
    const registrations = vi.fn(() => Promise.resolve([]));
    openHome({ editions: [TOURNAMENT] }, { registrations });

    const zone = await nextEdition('Tournoi de Noël');
    expect(within(zone).queryByRole('button')).toBeNull();
    expect(registrations).not.toHaveBeenCalled();
  });

  it('le jour même, dit « Aujourd’hui » et mène à sa page, sans inscription', async () => {
    const registrations = vi.fn(() => Promise.resolve([]));
    openHome({ editions: [{ ...INHOUSE, date: '2026-12-15' }] }, { registrations });

    const zone = await nextEdition('ArrakIn House #6');
    expect([...zone.querySelectorAll('p')].map((line) => line.textContent)).toEqual([
      'mardi 15 décembre',
      'Aujourd’hui',
    ]);
    expect(linksIn(zone)).toContainEqual(['Voir l’événement', '/event/e-ih']);
    expect(within(zone).queryByRole('button')).toBeNull();
    expect(registrations).not.toHaveBeenCalled();
  });

  it('sans événement à venir, le dit et mène aux événements', async () => {
    openHome({});

    const zone = await nextEdition('Aucun événement à venir');
    expect(linksIn(zone)).toEqual([['Tous les événements', '/events']]);
  });
});

describe('s’inscrire depuis l’accueil', () => {
  /** Un membre connecté, et ce que le serveur retient de son inscription. */
  const aMember = () => {
    let role: DesiredRole | null = null;
    return {
      ...NOBODY,
      hasSavedSession: () => true,
      currentUser: () =>
        Promise.resolve({
          accountId: 'u-1',
          name: 'Lanterne',
          role: 'member' as const,
          adminExpired: false,
        }),
      myRegistration: () => Promise.resolve(role),
      register: (_editionId: string, wanted: DesiredRole) => {
        role = wanted;
        return Promise.resolve();
      },
    };
  };

  it('un visiteur se connecte avec Discord, puis revient sur l’accueil', async () => {
    const signIn = vi.fn(() => Promise.resolve());
    openHome({ editions: [INHOUSE] }, { auth: { ...NOBODY, signIn } });

    fireEvent.click(await screen.findByRole('button', { name: 'S’inscrire avec Discord' }));

    await waitFor(() => {
      expect(signIn).toHaveBeenCalled();
    });
    expect(returnPath()).toBe('/');
  });

  it('un membre choisit son rôle et voit son inscription', async () => {
    openHome({ editions: [INHOUSE] }, { auth: aMember() });

    fireEvent.click(await screen.findByRole('button', { name: 'S’inscrire' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Jungle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

    expect(await screen.findByText('Tu es inscrit · Jungle')).toBeDefined();
  });

  it('une édition pleine le dit', async () => {
    const someone = {
      playerId: null,
      nickname: 'Hublot',
      role: 'TOP',
      rating: null,
      tier: null,
      teamTag: null,
    } as const;
    openHome(
      { editions: [{ ...INHOUSE, capacity: 1 }] },
      { auth: aMember(), registrations: () => Promise.resolve([someone]) },
    );

    const full = await screen.findByRole<HTMLButtonElement>('button', { name: 'Complet' });
    expect(full.disabled).toBe(true);
  });

  it('tant que la base en ligne ne sait pas inscrire, mène à la page de l’édition', async () => {
    openHome({ editions: [INHOUSE] }, { registrations: () => Promise.resolve(null) });

    expect(await screen.findByRole('link', { name: 'Voir l’événement' })).toBeDefined();
    expect(within(await nextEdition('ArrakIn House #6')).queryByRole('button')).toBeNull();
  });
});

describe('le top 3 de l’accueil', () => {
  const TOP = 'Le top 3 de la saison';

  it('montre les cartes des trois premiers, et mène au classement', async () => {
    openHome({
      players: [
        anEntry({ playerId: 'c', nickname: 'Cabestan', rating: 70 }),
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90 }),
        anEntry({ playerId: 'd', nickname: 'Dérive', rating: 62 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 80 }),
      ],
    });

    const zone = await screen.findByRole('region', { name: TOP });
    expect(
      within(zone)
        .getAllByRole('link')
        .map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')]),
    ).toEqual([
      ['Voir le profil de Amarre', '/player/a'],
      ['Voir le profil de Boussole', '/player/b'],
      ['Voir le profil de Cabestan', '/player/c'],
      [null, '/leaderboard'],
    ]);
  });

  it('disparaît tant que personne n’est classé', async () => {
    openHome({ editions: [TOURNAMENT], players: [anEntry({ games: 4 })] });

    await nextEdition('Tournoi de Noël');
    expect(screen.queryByRole('region', { name: TOP })).toBeNull();
  });
});

describe('l’agenda', () => {
  it('donne les éditions en cours, puis les suivantes, avec leur date', async () => {
    openWith(
      TOURNAMENT,
      aHeader({ editionId: 'e-lan', name: 'LAN d’hiver', type: 'lan', date: '2027-02-13' }),
      aHeader({
        editionId: 'e-l',
        name: 'Ligue des Marées',
        type: 'league_div2',
        date: '2026-12-04',
        streamed: true,
      }),
    );

    const zone = await agenda();
    expect(
      within(zone)
        .getAllByRole('list')
        .map((list) => [list.getAttribute('aria-label'), list.textContent]),
    ).toEqual([
      ['En cours', 'Ligue des MaréesLigue · Division 2 · Twitch4 déc.'],
      ['Ensuite', 'LAN d’hiverLAN13 févr. 2027'],
    ]);
    expect(linksIn(zone)).toEqual([
      ['Ligue des Marées', '/event/e-l'],
      ['Calendrier', '/events'],
      ['LAN d’hiver', '/event/e-lan'],
    ]);
  });

  it('dit qu’il n’y a rien d’autre de prévu', async () => {
    openWith(TOURNAMENT);

    expect((await agenda()).textContent).toContain('Rien d’autre de prévu pour l’instant.');
  });

  it.each([
    ['2026-12-31', 'Fin de la saison dans 16 jours'],
    ['2026-12-16', 'Fin de la saison dans 1 jour'],
    ['2026-12-15', 'Fin de la saison aujourd’hui'],
  ])('annonce la fin de la saison prévue le %s', async (plannedEndDate, text) => {
    openHome({ plannedEndDate });

    expect((await agenda()).textContent).toContain(text);
  });

  it.each([null, '2026-12-14'])('n’annonce rien quand la fin prévue est %s', async (date) => {
    openHome({ plannedEndDate: date });

    expect((await agenda()).textContent).not.toContain('Fin de la saison');
  });
});
