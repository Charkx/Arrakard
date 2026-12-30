import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamMember, TeamPageData } from '#src/features/team/team.ts';
import { aSeasonCard, aTeam, aTeamMatch, openSite } from '#support/render.tsx';
import { aHeader, aPermanentTeam, aScheduledMatch } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openTeam = (team: Partial<TeamPageData> = {}) =>
  openSite('/team/t-1', { teams: { 't-1': aTeam(team) } });

const aMember = (nickname: string, overrides: Partial<TeamMember> = {}): TeamMember => ({
  playerId: `p-${nickname}`,
  nickname,
  status: 'starter',
  card: null,
  ...overrides,
});

const rated = (rating: number, role: 'TOP' | 'SUP') => ({ ...aSeasonCard({ rating }), role });

const figures = () =>
  [...document.querySelectorAll('.ak-key-figure')].map((figure) => figure.textContent);

describe('la page d’une équipe', () => {
  it('montre son logo dans l’en-tête', async () => {
    openSite('/team/t-1', { teams: { 't-1': aTeam() }, logos: { 't-1': '/logo.webp' } });

    const logo = await screen.findByRole('img', { name: aTeam().tag });
    expect(logo.getAttribute('src')).toBe('/logo.webp');
  });

  it('montre son logo sur la carte de ses titulaires', async () => {
    openSite('/team/t-1', {
      teams: { 't-1': aTeam({ roster: [aMember('Hauban', { card: rated(90, 'TOP') })] }) },
      logos: { 't-1': '/logo.webp' },
    });

    const card = await screen.findByRole('link', { name: /Hauban/ });
    await vi.waitFor(() => {
      expect(card.querySelector('.ak-crest img')?.getAttribute('src')).toBe('/logo.webp');
    });
  });

  it('montre son nom, sa division, sa saison et la note moyenne de ses titulaires', async () => {
    openTeam({
      roster: [
        aMember('Vigie', { card: rated(70, 'SUP') }),
        aMember('Hauban', { card: rated(90, 'TOP') }),
        aMember('Banc', { status: 'sub', card: rated(60, 'TOP') }),
      ],
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Les Phares' })).toBeDefined();
    expect(screen.getByText('Div 1 · Saison 3')).toBeDefined();
    expect(screen.getByText('Note moyenne 80')).toBeDefined();
  });

  it('range les titulaires par rôle, et les autres à part, coach en dernier', async () => {
    openTeam({
      roster: [
        aMember('Cap', { status: 'coach' }),
        aMember('Neuf'),
        aMember('Vigie', { card: rated(70, 'SUP') }),
        aMember('Banc', { status: 'sub' }),
        aMember('Hauban', { card: rated(90, 'TOP') }),
      ],
    });
    const names = (region: string) =>
      within(screen.getByRole('region', { name: region }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(names('Titulaires')).toEqual(['/player/p-Hauban', '/player/p-Vigie', '/player/p-Neuf']);
    expect(names('Remplaçants et coach')).toEqual(['/player/p-Banc', '/player/p-Cap']);
  });

  it('compte une finale en plusieurs manches une seule fois, et comme un titre', async () => {
    const final = (n: number, winnerTeam: string) =>
      aTeamMatch({
        matchId: `f-${String(n)}`,
        matchNumber: n,
        isFinal: true,
        winnerTeam,
        won: winnerTeam === 'PHA',
      });
    openTeam({
      matches: [
        aTeamMatch({ winnerTeam: 'MAR', won: false }),
        final(2, 'PHA'),
        final(3, 'MAR'),
        final(4, 'PHA'),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires1', 'Défaites1', 'Titres1']);
    expect(document.querySelectorAll('.tm-matches > li')).toHaveLength(2);
  });

  it('compte un seul titre quand la finale écrit l’équipe de deux façons', async () => {
    const final = { isFinal: true, editionName: 'Coupe' };
    openTeam({
      teamColors: [
        aPermanentTeam({ id: 't-1', tag: 'PHA', name: 'Les Phares' }),
        aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' }),
      ],
      matches: [
        aTeamMatch({ ...final, matchId: 'f-1', matchNumber: 1 }),
        aTeamMatch({
          ...final,
          matchId: 'f-2',
          matchNumber: 2,
          teamA: 'marées',
          teamB: 'Les Phares',
          winnerTeam: 'Les Phares',
        }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires1', 'Défaites0', 'Titres1']);
    expect(document.querySelector('.ak-score')?.textContent).toBe('2–0');
  });

  it('met l’équipe à gauche, sous son nom et avec le tag de chacune', async () => {
    openTeam({
      teamColors: [aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' })],
      matches: [aTeamMatch({ teamA: 'MAR', teamB: 'PHA', winnerTeam: 'MAR', won: false })],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    const sides = [...document.querySelectorAll('.ak-side-name')].map((side) => side.textContent);
    expect(sides).toEqual(['Les Phares', 'Marées (vainqueur)']);
  });

  it('mène à la page de l’adversaire, pas à celle où l’on est déjà', async () => {
    openTeam({
      teamColors: [
        aPermanentTeam({ id: 't-1', tag: 'PHA', name: 'Les Phares' }),
        aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' }),
      ],
      matches: [aTeamMatch()],
    });

    const matches = within(await screen.findByRole('region', { name: 'Matchs' }));
    expect(matches.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Ligue des Phares',
      'Marées',
    ]);
    fireEvent.click(matches.getByRole('link', { name: 'Marées' }));

    expect(screen.getByTestId('address').textContent).toBe('/team/t-2');
  });

  it('dit que les notes manquent quand elles n’ont pas pu être lues', async () => {
    openTeam({ cardsUnread: true, roster: [aMember('Vigie')] });

    expect(await screen.findByRole('link', { name: 'Vigie' })).toBeDefined();
    expect(document.querySelector('.tm-note')).not.toBeNull();
  });

  it('garde la page d’une équipe archivée, marquée comme telle, avec ses matchs', async () => {
    openTeam({ archived: true, matches: [aTeamMatch()] });

    expect(await screen.findByText('Équipe archivée')).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Titulaires' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ligue des Phares' })).toBeDefined();
  });

  it('dit qu’une équipe neuve n’a ni titulaire ni match', async () => {
    openTeam();

    expect(await screen.findByText('Aucun titulaire pour l’instant.')).toBeDefined();
    expect(screen.getByText('Aucun match de ligue ou de tournoi.')).toBeDefined();
  });

  it('dit qu’un lien ne mène à aucune équipe', async () => {
    openSite('/team/inconnue');

    expect(await screen.findByRole('heading', { name: 'Équipe introuvable' })).toBeDefined();
  });
});

describe('la ligue en cours d’une équipe', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T12:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const teamColors = [
    aPermanentTeam({ divisions: ['div1'] }),
    aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées', divisions: ['div1'] }),
    aPermanentTeam({ id: 't-3', tag: 'BRI', name: 'Brisants', divisions: ['div1'] }),
  ];
  const league = {
    edition: aHeader({
      editionId: 'e-ligue',
      name: 'Ligue D1 #3',
      type: 'league_div1',
      date: '2026-12-01',
      hasPublishedResults: true,
      streamed: true,
    }),
    matches: [aTeamMatch({ winnerTeam: 'MAR' })],
    teamColors,
    scheduledMatches: [
      aScheduledMatch(),
      aScheduledMatch({
        scheduledMatchId: 'sm-autres',
        teams: [
          { id: 't-2', tag: 'MAR', name: 'Marées' },
          { id: 't-3', tag: 'BRI', name: 'Brisants' },
        ],
      }),
    ],
  };

  it('mène à la page des autres équipes, dans ses matchs à venir et son classement', async () => {
    openTeam({ league });

    await screen.findByRole('region', { name: 'Classement de la ligue' });
    const teamLinks = (region: string) =>
      within(screen.getByRole('region', { name: region }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'))
        .filter((address) => address?.startsWith('/team/'));
    expect(teamLinks('Matchs à venir')).toEqual(['/team/t-2']);
    expect(teamLinks('Classement de la ligue')).toEqual(['/team/t-2', '/team/t-3']);
  });

  it('donne son classement, où l’équipe est mise en avant', async () => {
    openTeam({ league });

    const zone = await screen.findByRole('region', { name: 'Classement de la ligue' });
    expect(within(zone).getByRole('link', { name: 'Ligue D1 #3' }).getAttribute('href')).toBe(
      '/event/e-ligue?tab=standings',
    );
    const rows = within(zone).getAllByRole('listitem');
    expect(
      rows.map((row) => [
        row.querySelector('.tm-standing-name')?.textContent,
        row.querySelector('.tm-record')?.textContent,
        row.getAttribute('aria-current'),
      ]),
    ).toEqual([
      ['Marées', '1 V · 0 D', null],
      ['Brisants', '0 V · 0 D', null],
      ['Les Phares', '0 V · 1 D', 'true'],
    ]);
  });

  it('ne montre que ses matchs à venir à elle', async () => {
    openTeam({ league });

    const zone = await screen.findByRole('region', { name: 'Matchs à venir' });
    expect(within(zone).getAllByRole('listitem')).toHaveLength(1);
    expect(zone.querySelector('.ak-matchup-note')?.textContent).toBe(
      'J3 · ven. 18 déc., 21:00 · Twitch',
    );
    const link = within(zone).getByRole('link', {
      name: 'Fiche de match\u00a0: Les Phares contre Marées',
    });
    expect(link.getAttribute('href')).toBe('/event/e-1/sheet/t-1/t-2');
  });

  it('compte un forfait au classement, pas au bilan, et ne l’annonce plus', async () => {
    const forfeit = aScheduledMatch({ ruling: { kind: 'forfeit', teamId: 't-2' } });
    openTeam({ league: { ...league, matches: [], scheduledMatches: [forfeit] } });

    const zone = await screen.findByRole('region', { name: 'Classement de la ligue' });
    expect(zone.querySelector('[aria-current="true"] .tm-record')?.textContent).toBe('1 V · 0 D');
    expect(screen.queryByRole('region', { name: 'Matchs à venir' })).toBeNull();
    const wins = [...document.querySelectorAll('.ak-key-figure')].find(
      (figure) => figure.querySelector('dt')?.textContent === 'Victoires',
    );
    expect(wins?.querySelector('dd')?.textContent).toBe('0');
  });

  it('sans ligue en cours, ni classement ni match à venir', async () => {
    openTeam();

    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });
    expect(screen.queryByRole('region', { name: 'Classement de la ligue' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Matchs à venir' })).toBeNull();
  });
});
