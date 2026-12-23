import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  toMatches,
  type EditionPageData,
  type MatchPlayerRow,
  type StandingRow,
} from '#src/features/edition/edition.ts';
import { EditionBanner } from '#src/shared/banner/EditionBanner.tsx';
import { aMatch, aProfile, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'] as const;

/** Un match complet : cinq lignes de rôle, PHA contre MAR. */
function aFullMatch(
  matchNumber: number,
  overrides: Partial<MatchPlayerRow> = {},
): MatchPlayerRow[] {
  return ROLES.flatMap((role, line) =>
    (['A', 'B'] as const).map((side) => ({
      matchId: `m${String(matchNumber)}`,
      matchNumber,
      matchday: null,
      isFinal: false,
      durationSeconds: 1865,
      winnerTeam: 'PHA',
      mvp: null,
      line,
      side,
      playerId: `p-${side}${String(line)}`,
      nickname: `${side === 'A' ? 'Phare' : 'Marée'} ${role}`,
      team: side === 'A' ? 'PHA' : 'MAR',
      role,
      champion: side === 'A' ? 'Ornn' : 'Gnar',
      result: side === 'A' ? ('win' as const) : ('loss' as const),
      kills: 3,
      deaths: 1,
      assists: 7,
      ...overrides,
    })),
  );
}

function aStanding(overrides: Partial<StandingRow> = {}): StandingRow {
  return {
    playerId: 'p-lanterne',
    nickname: 'Lanterne',
    rank: 1,
    team: 'PHA',
    role: 'TOP',
    champion: 'Ornn',
    wins: 2,
    losses: 0,
    kills: 6,
    deaths: 2,
    assists: 14,
    isEventMvp: false,
    resultPoints: 20,
    statPoints: 12,
    mvpPoints: 0,
    points: 32,
    ...overrides,
  };
}

function anEdition(overrides: Partial<EditionPageData> = {}): EditionPageData {
  return {
    edition: {
      editionId: 'e-1',
      name: 'Ligue D1 #2',
      type: 'league_div1',
      date: '2026-02-09',
      seasonName: 'Saison 3',
      location: null,
      description: null,
      bannerPattern: null,
      eventMvp: null,
      closedAt: null,
      hasPublishedResults: false,
      hasPublishedFinal: false,
    },
    standings: [],
    matches: [],
    participants: [],
    ...overrides,
  };
}

describe('la page d’une édition', () => {
  it('s’ouvre depuis l’historique d’un joueur', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aProfile(), matches: [aMatch({ editionId: 'e-1' })] } },
      editions: { 'e-1': anEdition() },
    });

    fireEvent.click(await screen.findByRole('link', { name: 'Ligue D1 #2' }));

    expect(screen.getByTestId('address').textContent).toBe('/event/e-1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ligue D1 #2' })).toBeDefined();
  });

  it.each([
    { bannerPattern: 'moon', shown: 'moon', why: 'choisi par l’admin' },
    { bannerPattern: null, shown: 'hexagons', why: 'de son type, sans motif choisi' },
  ] as const)('porte la bannière du motif $why', async ({ bannerPattern, shown }) => {
    const { edition } = anEdition();
    const { container } = openSite('/event/e-1', {
      editions: { 'e-1': anEdition({ edition: { ...edition, bannerPattern } }) },
    });
    await screen.findByRole('heading', { level: 1 });

    const expected = render(<EditionBanner pattern={shown} />).container.querySelector('svg');
    expect(container.querySelector('.ak-banner svg')?.innerHTML).toBe(expected?.innerHTML);
  });

  it('montre le classement de soirée de la base, avec les points de chaque joueur', async () => {
    openSite('/event/e-1', {
      editions: {
        'e-1': anEdition({
          standings: [
            aStanding({
              playerId: 'a',
              nickname: 'Lanterne',
              rank: 1,
              points: 32,
              isEventMvp: true,
            }),
            aStanding({ playerId: 'b', nickname: 'Boussole', rank: 2, points: 25 }),
          ],
        }),
      },
    });

    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(
      rows.map((r) => [
        r.querySelector('.ev-team-link')?.textContent,
        r.querySelector('.ev-soiree-pts')?.textContent,
      ]),
    ).toEqual([
      ['Lanterne', '32'],
      ['Boussole', '25'],
    ]);
    const [first] = rows;
    if (!first) throw new Error('Le classement de soirée est vide.');
    expect(within(first).getByText(/MVP/)).toBeDefined();
  });

  it('montre, pour chaque match, ses cinq lignes de rôle, les champions, les K/D/A et l’équipe gagnante', async () => {
    openSite('/event/e-1', {
      editions: {
        'e-1': anEdition({
          edition: { ...anEdition().edition, type: 'inhouse' },
          matches: toMatches(aFullMatch(1)),
        }),
      },
    });

    expect(await screen.findByText('PHA gagne')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Voir le détail du match 1' }));

    const rows = document.querySelectorAll('.ev-match-row');
    expect([...rows].map((r) => r.querySelector('.ev-role-pill')?.textContent)).toEqual([...ROLES]);
    const [a, b] = [...(rows[0]?.querySelectorAll('.ev-perf') ?? [])];
    expect([
      a?.querySelector('.ev-perf-name')?.textContent,
      a?.querySelector('.ev-perf-kda')?.textContent,
    ]).toEqual(['Phare TOP', '3/1/7']);
    expect([
      b?.querySelector('.ev-perf-name')?.textContent,
      b?.querySelector('.ev-perf-kda')?.textContent,
    ]).toEqual(['Marée TOP', '3/1/7']);
    expect(a?.classList.contains('win')).toBe(true);
    expect(screen.getAllByRole('img', { name: 'Ornn' })).toHaveLength(5);
  });

  it('groupe les matchs d’une ligue par journée, dans l’ordre', async () => {
    openSite('/event/e-1', {
      editions: {
        'e-1': anEdition({
          matches: toMatches([
            ...aFullMatch(1, { matchday: 2 }),
            ...aFullMatch(2, { matchday: 1 }),
            ...aFullMatch(3, { matchday: 2, isFinal: true }),
          ]),
        }),
      },
    });

    const days = await screen.findAllByRole('heading', { level: 3 });
    expect(days.map((d) => d.textContent)).toEqual(['Journée 1', 'Journée 2']);
    expect([...document.querySelectorAll('.ev-match-no')].map((m) => m.textContent)).toEqual([
      'Match 2',
      'Match 1',
      'Finale · Match 3',
    ]);
  });

  it('montre les participants d’un événement externe, qui n’a pas de match', async () => {
    openSite('/event/e-lan', {
      editions: {
        'e-lan': anEdition({
          edition: {
            ...anEdition().edition,
            editionId: 'e-lan',
            name: 'LAN de printemps',
            type: 'external_event',
            location: 'Lyon',
          },
          participants: [
            { playerId: 'a', nickname: 'Amarre' },
            { playerId: 's', nickname: 'Sextant' },
          ],
        }),
      },
    });

    expect(await screen.findByText('Participants')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Amarre' })).toBeDefined();
    expect(screen.getByText('Lyon')).toBeDefined();
    expect(screen.queryByText('Matchs')).toBeNull();
  });

  it('dit qu’un lien ne mène à aucune édition', async () => {
    openSite('/event/inconnue', { editions: {} });

    expect(await screen.findByRole('heading', { name: 'Édition introuvable' })).toBeDefined();
  });

  it('dit quand l’édition n’a pas pu être chargée', async () => {
    openSite('/event/e-1', { editions: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être chargée');
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/event/e-1', { editions: { 'e-1': anEdition({ standings: [aStanding()] }) } });

    expect(await screen.findByText('Night standings')).toBeDefined();
    expect(screen.getByText('League · Division 1')).toBeDefined();
  });
});

describe('le statut d’une édition (ADR 0013)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const header = anEdition().edition;

  it.each([
    ['à venir', { ...header, date: '2026-03-01' }, 'À venir'],
    ['en cours, sans finale publiée', { ...header, hasPublishedResults: true }, 'En cours'],
    [
      'terminée, finale publiée',
      { ...header, hasPublishedResults: true, hasPublishedFinal: true },
      'Terminée',
    ],
    [
      'terminée, clôturée par un admin',
      { ...header, closedAt: '2026-02-10T20:00:00Z' },
      'Terminée',
    ],
  ])('s’affiche %s', async (_case, edition, label) => {
    openSite('/event/e-1', { editions: { 'e-1': anEdition({ edition }) } });

    expect(await screen.findByText(label)).toBeDefined();
  });

  it.each([
    [{ ...header, date: '2026-03-01' }, 'Upcoming'],
    [header, 'Ongoing'],
    [{ ...header, closedAt: '2026-02-10T20:00:00Z' }, 'Completed'],
  ])('se lit en anglais : %#', async (edition, label) => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/event/e-1', { editions: { 'e-1': anEdition({ edition }) } });

    expect(await screen.findByText(label)).toBeDefined();
  });
});
