import type { DesiredRole } from '@arrakis/backend/domain';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { returnPath } from '#src/data/discord-return.ts';
import type { HomeEdition } from '#src/features/home/home.ts';
import { withClipboard } from '#support/clipboard.ts';
import { aHeader, aHomeRecap, anEntry, NOBODY, openSite, type SiteData } from '#support/render.tsx';
import { aPermanentTeam, aScheduledMatch, newcomersNamed } from '#support/site-data.ts';

beforeEach(() => {
  vi.stubEnv('TZ', 'Europe/Paris');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T21:40:00Z') });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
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

  it.each([
    ['2026-12-15T17:10:00Z', 'Dans 2 heures'],
    ['2026-12-15T19:15:00Z', 'Dans 45 minutes'],
    ['2026-12-15T21:40:00Z', 'Aujourd’hui'],
  ])('le jour même, compte jusqu’à l’heure de début : à %s, « %s »', async (now, label) => {
    vi.setSystemTime(new Date(now));
    openWith({ ...INHOUSE, date: '2026-12-15', startTime: '21:00' });

    const zone = await nextEdition('ArrakIn House #6');
    expect([...zone.querySelectorAll('p')].map((line) => line.textContent)).toEqual([
      'mardi 15 décembre à 21:00',
      label,
    ]);
  });

  it('donne l’heure de début après la date, avant le jour même', async () => {
    openWith({ ...INHOUSE, startTime: '21:00' });

    expect((await nextEdition('ArrakIn House #6')).textContent).toContain(
      'Prochain événement · dimanche 20 décembre à 21:00',
    );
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

  it('donne l’heure de début des éditions qui suivent, et la tait une fois le jour passé', async () => {
    openWith(
      TOURNAMENT,
      aHeader({ name: 'LAN d’hiver', type: 'lan', date: '2027-02-13', startTime: '10:00' }),
      aHeader({
        editionId: 'e-l',
        name: 'Ligue des Marées',
        type: 'league_div2',
        date: '2026-12-04',
        startTime: '21:00',
      }),
    );

    const rows = within(await agenda()).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Ligue des MaréesLigue · Division 24 déc.',
      'LAN d’hiver10:00 · LAN13 févr. 2027',
    ]);
  });

  it('donne le prochain match d’une ligue en cours, et lui seul', async () => {
    const league = aHeader({
      editionId: 'e-ligue',
      name: 'Ligue D1 #3',
      type: 'league_div1',
      date: '2026-12-01',
      hasPublishedResults: true,
    });
    openHome({
      editions: [league],
      scheduledMatches: [
        aScheduledMatch({ scheduledMatchId: 'autre', editionId: 'e-autre' }),
        aScheduledMatch({
          scheduledMatchId: 'passé',
          editionId: 'e-ligue',
          startsAt: '2026-12-14T20:00:00.000Z',
        }),
        aScheduledMatch({ editionId: 'e-ligue' }),
      ],
    });

    const list = within(await agenda()).getByRole('list', { name: 'En cours' });
    expect([...list.querySelectorAll('.home-next-match')].map((line) => line.textContent)).toEqual([
      'J3 · PHA vs MAR · ven. 18 déc., 21:00',
    ]);
    expect(linksIn(list)).toEqual([
      ['Ligue D1 #3', '/event/e-ligue'],
      ['PHA', '/team/t-1'],
      ['MAR', '/team/t-2'],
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

  it('mène à l’album à côté de la fin de la saison', async () => {
    openHome({ plannedEndDate: '2026-12-31' });

    const link = within(await agenda()).getByRole('link', { name: 'Voir l’album' });
    expect(link.getAttribute('href')).toBe('/album');
  });

  it.each([null, '2026-12-14'])('n’annonce rien quand la fin prévue est %s', async (date) => {
    openHome({ plannedEndDate: date });

    expect((await agenda()).textContent).not.toContain('Fin de la saison');
  });
});

describe('le récap de la dernière publication', () => {
  const block = () => screen.findByRole('region', { name: 'Dernière édition' });
  const aRiser = (n: number) => ({
    playerId: `p-${String(n)}`,
    nickname: `Joueur ${String(n)}`,
    ratingBefore: 70,
    ratingAfter: 90 - n,
    tier: 'gold' as const,
    tierUp: n === 1,
  });

  it('dit quelle édition, quand, son vainqueur, le résumé et le MVP avec son rôle', async () => {
    openHome({ lastRecap: aHomeRecap({ newcomerCount: 1 }) });

    const zone = await block();
    expect(within(zone).getByRole('heading', { level: 2 }).textContent).toBe('ArrakIn House #5');
    // 22 h 30 UTC : encore le 21 novembre à Paris.
    expect(within(zone).getByText('Dernière édition · 21 novembre')).toBeDefined();
    expect(within(zone).getByText('Demacia')).toBeDefined();
    expect(zone.querySelector('.recap-summary')?.textContent.trim()).toBe(
      'Finale gagnée 2–1 contre Targon. 1 joueur reçoit sa première note de la saison.',
    );
    expect(zone.querySelector('.recap-mvp')?.textContent).toContain('LanterneJungle');
    expect(linksIn(zone)).toEqual([
      ['Détails', '/event/e-1'],
      ['Lanterne', '/player/p-lanterne'],
      ['Hauban', '/player/p-hauban'],
    ]);
  });

  it('ne laisse pas deviner que des joueurs descendent', async () => {
    const textWith = async (tierChangeCount: number) => {
      // La base donne ce nombre : même là, l'accueil n'en dit rien.
      openHome({ lastRecap: Object.assign(aHomeRecap({ newcomerCount: 1 }), { tierChangeCount }) });
      const text = (await block()).textContent;
      cleanup();
      return text;
    };

    // Un joueur monte et deux descendent : la page est celle où il est seul à bouger.
    expect(await textWith(3)).toBe(await textWith(1));
  });

  it('écrit l’année d’une publication qui n’est pas de cette année', async () => {
    openHome({ lastRecap: aHomeRecap({ publishedAt: '2025-04-11T12:00:00Z' }) });

    expect((await block()).textContent).toContain('Dernière édition · 11 avril 2025');
  });

  it('montre les cinq premiers qui montent, et plie les autres', async () => {
    openHome({ lastRecap: aHomeRecap({ risers: [1, 2, 3, 4, 5, 6].map(aRiser) }) });

    const list = within(await block()).getByRole('list', { name: 'Qui monte' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.querySelector('a')?.textContent),
    ).toEqual(['Joueur 1', 'Joueur 2', 'Joueur 3', 'Joueur 4', 'Joueur 5']);
    expect(list.textContent).toContain('Or+19');
    const others = within(await block())
      .getByText('1 autre joueur')
      .closest('details');
    expect(others?.open).toBe(false);
    expect(others?.textContent).toContain('Joueur 6');
  });

  it('nomme les nouveaux : les cinq premiers, puis les autres à déplier', async () => {
    const nicknames = [1, 2, 3, 4, 5, 6, 7].map((n) => `Mousse-${String(n)}`);
    openHome({
      lastRecap: aHomeRecap({ newcomerCount: 7, newcomers: newcomersNamed(...nicknames) }),
    });

    const zone = await block();
    const heading = within(zone).getByRole('heading', { name: 'Première note de la saison' });
    expect(heading.tagName).toBe('H3');
    const fold = within(zone).getByText('2 autres joueurs').closest('details');
    expect(fold?.open).toBe(false);
    const inFold = (link: Element) => fold?.contains(link) === true;
    const links = [...zone.querySelectorAll('a[href^="/player/p-mousse"]')];
    expect(links.filter((l) => !inFold(l)).map((l) => l.textContent)).toEqual(
      nicknames.slice(0, 5),
    );
    expect(links.filter(inFold).map((l) => l.textContent)).toEqual(nicknames.slice(5));
  });

  it('cinq nouveaux ou moins se lisent sans rien déplier', async () => {
    openHome({
      lastRecap: aHomeRecap({ newcomerCount: 1, newcomers: newcomersNamed('Vigie') }),
    });

    const zone = await block();
    expect(within(zone).getByRole('link', { name: 'Vigie' })).toBeDefined();
    expect(zone.querySelector('details')).toBeNull();
  });

  it('ne dit rien de ce qu’il ne connaît pas', async () => {
    openHome({
      lastRecap: aHomeRecap({
        winnerTeam: null,
        final: null,
        eventMvp: null,
        eventMvpRole: null,
        risers: [],
      }),
    });

    const zone = await block();
    expect(within(zone).queryByText('Vainqueur')).toBeNull();
    expect(within(zone).queryByText('MVP')).toBeNull();
    expect(zone.querySelector('.recap-summary')).toBeNull();
    expect(within(zone).getByText('Aucune note ne monte avec ces résultats.')).toBeDefined();
  });

  it('garde le vainqueur quand le score de la finale n’est pas connu', async () => {
    openHome({ lastRecap: aHomeRecap({ final: null }) });

    const zone = await block();
    expect(within(zone).getByText('Demacia')).toBeDefined();
    expect(zone.textContent).not.toContain('Finale gagnée');
  });

  it('est masqué tant que rien n’est publié', async () => {
    openHome({ lastRecap: null });

    await agenda();
    expect(screen.queryByRole('region', { name: 'Dernière édition' })).toBeNull();
  });

  it('se lit en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openHome({ lastRecap: aHomeRecap() });

    const zone = await screen.findByRole('region', { name: 'Latest edition' });
    expect(zone.textContent).toContain('Latest edition · 21 November');
    expect(zone.textContent).toContain('Won the final 2–1 against Targon.');
    expect(within(zone).getByRole('button', { name: 'Share' })).toBeDefined();
  });
});

describe('partager le dernier récap', () => {
  const LINK = `${window.location.origin}/event/e-1?recap=r-1`;
  const share = async () => {
    openHome({ lastRecap: aHomeRecap() });
    fireEvent.click(await screen.findByRole('button', { name: 'Partager' }));
    await act(() => Promise.resolve());
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('copie le lien du récap, et le dit', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    withClipboard({ writeText });

    await share();

    expect(writeText).toHaveBeenCalledWith(LINK);
    const news = await screen.findByText('Lien copié.');
    expect(news.closest('[aria-live="polite"]')).not.toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('remplace l’annonce à une seconde copie : elle se remarque, et se relit', async () => {
    withClipboard({ writeText: () => Promise.resolve() });
    await share();
    const first = await screen.findByText('Lien copié.');

    fireEvent.click(screen.getByRole('button', { name: 'Partager' }));

    await waitFor(() => {
      expect(screen.getByText('Lien copié.')).not.toBe(first);
    });
  });

  it.each([
    ['refuse', { writeText: () => Promise.reject(new Error('Refusé')) }],
    ['n’a pas de presse-papiers', undefined],
  ])('montre le lien sélectionné si le navigateur %s', async (_case, clipboard) => {
    withClipboard(clipboard);

    await share();

    const field = await screen.findByRole<HTMLInputElement>('textbox', {
      name: /^La copie n’a pas marché. Copie ce lien/,
    });
    expect(field.value).toBe(LINK);
    expect(field.readOnly).toBe(true);
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, LINK.length]);
    expect(screen.queryByText('Lien copié.')).toBeNull();
  });

  it('sélectionne de nouveau le lien après un second refus', async () => {
    withClipboard(undefined);
    await share();
    const field = await screen.findByRole<HTMLInputElement>('textbox');
    field.setSelectionRange(0, 0);

    const button = screen.getByRole('button', { name: 'Partager' });
    button.focus();
    fireEvent.click(button);

    await waitFor(() => {
      expect(document.activeElement).toBe(field);
    });
    expect(field.selectionEnd).toBe(LINK.length);
  });
});

describe('les modules de l’accueil', () => {
  const moduleOf = async (name: string) => within(await screen.findByRole('region', { name }));

  it('donne les records, chacun avec un lien vers son joueur', async () => {
    openHome({
      players: [
        anEntry({
          playerId: 'p-1',
          nickname: 'Lanterne',
          rating: 80,
          previousRating: 66,
          kda: 5.03,
          winrate: 71,
          games: 9,
        }),
      ],
      mostEventMvps: { playerId: 'p-1', nickname: 'Lanterne', archived: false, titles: 1 },
    });
    const records = await moduleOf('Records de la saison');

    expect(records.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Meilleur KDALanterne5,03',
      'Plus de MVP de soiréeLanterne1',
      'Meilleur winrateLanterne71\u00a0%',
      'Plus grosse hausse à la dernière éditionLanterne+14',
    ]);
    expect(records.getAllByRole('link')[0]?.getAttribute('href')).toBe('/player/p-1');
  });

  it('nomme un roi des MVP archivé, sans lien vers sa page retirée', async () => {
    openHome({
      mostEventMvps: { playerId: 'p-9', nickname: 'Vigie', archived: true, titles: 3 },
    });
    const records = await moduleOf('Records de la saison');

    expect(records.getByText('Vigie')).toBeDefined();
    expect(records.queryByRole('link')).toBeNull();
  });

  it('montre les quatre premières équipes de la ligue en cours, et y mène', async () => {
    const teams = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((tag) =>
      aPermanentTeam({ id: `t-${tag}`, tag, name: `Équipe ${tag}`, divisions: ['div2'] }),
    );
    openHome({
      league: {
        edition: aHeader({
          editionId: 'e-ligue',
          type: 'league_div2',
          date: '2026-12-01',
          hasPublishedResults: true,
        }),
        matches: [
          { matchNumber: 1, winnerTeam: 'EEE', isFinal: false, teamA: 'AAA', teamB: 'EEE' },
        ],
        teamColors: teams,
      },
    });
    const league = await moduleOf('Ligue · Division 2');

    expect(league.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual(
      [
        ['Équipe EEE', '/team/t-EEE'],
        ['Équipe BBB', '/team/t-BBB'],
        ['Équipe CCC', '/team/t-CCC'],
        ['Équipe DDD', '/team/t-DDD'],
        ['Toute la ligue →', '/event/e-ligue'],
      ],
    );
    expect(league.getByText('1 V, 0 D')).toBeDefined();
  });

  it('compte les forfaits de cette ligue, et d’elle seule (ADR 0064)', async () => {
    const ruling = { kind: 'forfeit', teamId: 't-2' } as const;
    openHome({
      league: {
        edition: aHeader({ editionId: 'e-ligue', type: 'league_div2', date: '2026-12-01' }),
        matches: [],
        teamColors: [],
      },
      scheduledMatches: [
        aScheduledMatch({ editionId: 'e-ligue', ruling }),
        aScheduledMatch({ scheduledMatchId: 'sm-2', editionId: 'e-autre', ruling }),
      ],
    });
    const league = await moduleOf('Ligue · Division 2');

    expect(league.getByText('1 V, 0 D')).toBeDefined();
    expect(league.getByText('0 V, 1 D')).toBeDefined();
  });

  it('compte la communauté, au singulier comme au pluriel', async () => {
    openHome({
      players: [anEntry({ playerId: 'p-1', tier: 'gold' })],
      playedEditions: [{ matchCount: 7 }, { matchCount: 5 }],
    });
    const community = await moduleOf('La communauté');

    expect(community.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '1 joueur',
      '2 éditions',
      '12 matchs',
      'Or 1',
    ]);
  });

  it('au début d’une saison, dit dans chaque module ce qui manque', async () => {
    openHome({});

    expect((await moduleOf('Records de la saison')).getByText(/Il faut 5 parties/)).toBeDefined();
    expect((await moduleOf('Ligue')).getByText('Aucune ligue en cours.')).toBeDefined();
    expect((await moduleOf('La communauté')).getByText(/Les chiffres arrivent/)).toBeDefined();
  });

  it('masque un module dont la lecture a échoué, sans dire que la saison est vide', async () => {
    openHome({ seasonUnread: true });

    await moduleOf('Ligue');
    expect(screen.queryByRole('region', { name: 'Records de la saison' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'La communauté' })).toBeNull();
    cleanup();

    openHome({ leagueUnread: true });
    await moduleOf('La communauté');
    expect(screen.queryByRole('region', { name: 'Ligue' })).toBeNull();
  });
});
