import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aListedEdition, openSite } from '#support/render.tsx';

const LEAGUE = aListedEdition({
  editionId: 'e-ligue',
  name: 'Ligue des Phares',
  type: 'league_div2',
  date: '2026-12-12',
  streamed: true,
  hasPublishedResults: true,
  lastMatchday: 5,
});
const CHRISTMAS = aListedEdition({
  name: 'Tournoi de Noël',
  type: 'tournament',
  date: '2026-12-20',
  subtitle: 'Édition spéciale fêtes',
  streamed: true,
});
const EVENING = aListedEdition({
  name: 'Soirée des dunes',
  date: '2026-11-21',
  hasPublishedResults: true,
  hasPublishedFinal: true,
  finalGames: [{ matchNumber: 3, winnerTeam: 'Targon', isFinal: true }],
  eventMvp: 'Hauban',
});
const THREE_EDITIONS = { listedEditions: [EVENING, CHRISTMAS, LEAGUE] };

/** Le texte de chaque ligne d'un groupe, dans l'ordre. */
const rowsOf = async (group: string) =>
  within(await screen.findByRole('list', { name: group }))
    .getAllByRole('link')
    .map((row) => row.textContent);

/** La ligne qui porte ce nom. */
const rowOf = async (name: string) => (await screen.findByText(name)).closest('a');

const filterBy = async (name: string) => {
  const filters = within(await screen.findByRole('group', { name: 'Type d’événement' }));
  fireEvent.click(filters.getByRole('button', { name }));
};
const address = () => screen.getByTestId('address').textContent;

beforeEach(() => {
  vi.stubEnv('TZ', 'Europe/Paris');
  vi.useFakeTimers({ now: new Date('2026-12-15T21:40:00.000Z'), toFake: ['Date'] });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la page Événements', () => {
  it('range les éditions en trois groupes, chacun avec son nombre', async () => {
    openSite('/events', {
      listedEditions: [...THREE_EDITIONS.listedEditions, aListedEdition({ date: '2026-12-26' })],
    });
    await screen.findByText('Ligue des Phares');

    const groups = screen
      .getAllByRole('heading', { level: 2 })
      .map((title) => title.parentElement?.textContent);
    expect(groups).toEqual(['En cours1', 'À venir2', 'Terminées1']);
  });

  it('montre la date, le nom, le sous-titre, le type et la diffusion d’une édition', async () => {
    openSite('/events', THREE_EDITIONS);

    expect(await rowsOf('À venir')).toEqual([
      '20déc.Tournoi de NoëlÉdition spéciale fêtesTournoi · Twitch',
    ]);
  });

  it('montre le lieu devant le sous-titre', async () => {
    const lan = { type: 'lan', date: '2026-12-20', location: 'Port-Louis' } as const;
    openSite('/events', {
      listedEditions: [
        aListedEdition({ ...lan, name: 'LAN A', subtitle: '40 places' }),
        aListedEdition({ ...lan, name: 'LAN B' }),
      ],
    });

    expect((await rowOf('LAN A'))?.textContent).toContain('Port-Louis · 40 places');
    expect((await rowOf('LAN B'))?.textContent).toBe('20déc.LAN BPort-LouisLAN');
  });

  it('montre l’heure de début en premier, jusqu’à la fin de son jour', async () => {
    openSite('/events', {
      listedEditions: [
        { ...CHRISTMAS, startTime: '20:00' },
        aListedEdition({ name: 'Ce soir', date: '2026-12-15', startTime: '21:00' }),
        { ...LEAGUE, startTime: '21:00' },
      ],
    });

    expect((await rowOf('Tournoi de Noël'))?.textContent).toContain(
      '20:00 · Édition spéciale fêtes',
    );
    expect((await rowOf('Ce soir'))?.textContent).toContain('21:00');
    expect((await rowOf('Ligue des Phares'))?.textContent).not.toContain('21:00');
  });

  it('montre le vainqueur et le MVP d’une édition terminée', async () => {
    openSite('/events', THREE_EDITIONS);

    expect(await rowsOf('Terminées')).toEqual([
      '21nov.Soirée des dunesVainqueur : TargonMVP HaubanIn House',
    ]);
  });

  it('dit « Vainqueur » aux lecteurs d’écran, dans la langue du site', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/events', THREE_EDITIONS);

    expect(await screen.findByRole('link', { name: /Winner: Targon/ })).toBeDefined();
    expect(screen.getByText('Winner:').className).toBe('sr-only');
  });

  it('n’invente ni vainqueur ni MVP quand une édition terminée n’en a pas', async () => {
    openSite('/events', {
      listedEditions: [
        aListedEdition({ name: 'Clôturée', closedAt: '2026-11-22T10:00:00.000Z' }),
        aListedEdition({
          name: 'Ligue d’une saison close',
          type: 'league_div1',
          date: '2026-03-10',
          hasPublishedResults: true,
          lastMatchday: 5,
          seasonClosed: true,
        }),
      ],
    });

    expect(await rowsOf('Terminées')).toEqual([
      '21nov.ClôturéeIn House',
      '10marsLigue d’une saison closeLigue · Division 1',
    ]);
  });

  it('montre la dernière journée publiée d’une ligue en cours', async () => {
    openSite('/events', THREE_EDITIONS);

    expect(await rowsOf('En cours')).toEqual([
      '12déc.Ligue des PharesJournée 5Ligue · Division 2 · Twitch',
    ]);
  });

  it('n’annonce aucune journée sans journée publiée, ni hors d’une ligue', async () => {
    openSite('/events', {
      listedEditions: [
        { ...LEAGUE, lastMatchday: null },
        { ...CHRISTMAS, date: '2026-12-15', lastMatchday: 1 },
      ],
    });
    await screen.findByText('Ligue des Phares');

    expect(screen.queryByText(/Journée/)).toBeNull();
  });

  it('précise l’année d’une date qui n’est pas de l’année en cours', async () => {
    openSite('/events', {
      listedEditions: [aListedEdition({ name: 'Avril', date: '2027-04-03' })],
    });

    expect((await rowOf('Avril'))?.textContent).toContain('3avr. 2027');
  });

  it('déduit le statut au jour de Paris, pas à celui du visiteur', async () => {
    // 23 h 30 UTC le 15 : à Paris, on est déjà le 16.
    vi.setSystemTime(new Date('2026-12-15T23:30:00.000Z'));
    openSite('/events', {
      listedEditions: [
        aListedEdition({ name: 'Déplacement', type: 'external_lan', date: '2026-12-15' }),
      ],
    });

    expect(await rowsOf('Terminées')).toHaveLength(1);
  });

  it('chaque ligne ouvre la page de l’édition', async () => {
    openSite('/events', THREE_EDITIONS);

    fireEvent.click(await screen.findByRole('link', { name: /Ligue des Phares/ }));

    expect(address()).toBe('/event/e-ligue');
  });

  it('un filtre ne garde que ses éditions et s’inscrit dans l’adresse, « Tous » les rend', async () => {
    openSite('/events', THREE_EDITIONS);

    await filterBy('Tournois');

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'À venir',
    ]);
    expect(address()).toBe('/events?type=tournament');

    await filterBy('Tous');

    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(address()).toBe('/events');
  });

  it('une adresse partagée rouvre la page avec son filtre', async () => {
    openSite('/events?type=league_div2', THREE_EDITIONS);

    const filter = await screen.findByRole('button', { name: 'Ligue Div 2' });
    expect(filter.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('Tournoi de Noël')).toBeNull();
  });

  it('dit quand aucun événement ne correspond au filtre, et garde les filtres', async () => {
    openSite('/events?type=lan', THREE_EDITIONS);

    expect(await screen.findByText('Aucun événement de ce type')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Tous' })).toBeDefined();
  });

  it('dit quand il n’y a encore aucun événement', async () => {
    openSite('/events', { listedEditions: [] });

    expect(await screen.findByText('Aucun événement pour l’instant')).toBeDefined();
  });

  it('dit que la page charge, puis quand les événements n’ont pas pu être chargés', async () => {
    openSite('/events', { listedEditions: 'fails' });

    expect(screen.getByText('Chargement…')).toBeDefined();
    expect((await screen.findByRole('alert')).textContent).toContain('n’ont pas pu être chargés');
  });

  it('se lit aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/events', THREE_EDITIONS);

    expect(await rowsOf('Ongoing')).toEqual([
      '12DecLigue des PharesDay 5League · Division 2 · Twitch',
    ]);
  });
});
