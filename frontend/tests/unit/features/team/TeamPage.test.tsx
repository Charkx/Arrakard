import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamMatch, TeamMember, TeamPageData } from '#src/features/team/team.ts';
import {
  aSeasonCard,
  aTeam,
  aTeamMatch,
  aTeamPerformance,
  goBack,
  openSite,
} from '#support/render.tsx';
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

  it('montre son nom, sa division, sa première saison et la note moyenne de ses titulaires', async () => {
    openTeam({
      roster: [
        aMember('Vigie', { card: rated(70, 'SUP') }),
        aMember('Hauban', { card: rated(90, 'TOP') }),
        aMember('Banc', { status: 'sub', card: rated(60, 'TOP') }),
      ],
      matches: [
        aTeamMatch(),
        aTeamMatch({
          matchId: 'm-0',
          editionId: 'e-0',
          editionDate: '2024-05-01',
          seasonId: 's-1',
          seasonName: 'Saison 1',
        }),
      ],
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Les Phares' })).toBeDefined();
    expect(screen.getByText('Div 1 · depuis « Saison 1 »')).toBeDefined();
    expect(figures()).toContain('Note80en moyenne');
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
        aTeamMatch({ winnerTeam: 'MAR', won: false, matchday: 1 }),
        final(2, 'PHA'),
        final(3, 'MAR'),
        final(4, 'PHA'),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires1sur 2 séries', 'Titres1']);
    expect(document.querySelectorAll('.ak-series')).toHaveLength(2);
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

    expect(figures()).toEqual(['Victoires1sur 1 série', 'Titres1']);
    expect(document.querySelector('.ak-score')?.textContent).toBe('2–0');
  });

  it('se reconnaît sous son tag et sous son nom même si la lecture des équipes échoue', async () => {
    const byName = { teamB: 'Les Phares', teamA: 'MAR', winnerTeam: 'Les Phares' };
    openTeam({
      teamColors: [],
      matches: [
        aTeamMatch(),
        aTeamMatch({ matchId: 'm-2', matchNumber: 2, matchday: 2, ...byName }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()[0]).toBe('Victoires2sur 2 séries');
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

    const matches = within(await screen.findByRole('region', { name: 'Historique' }));
    expect(matches.getAllByRole('link').map((link) => link.textContent)).toEqual(['Marées']);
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
    expect(screen.getByText(/^Ligue des Phares, Journée 1/)).toBeDefined();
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

describe('ce que la bannière d’une équipe raconte', () => {
  const story = () => document.querySelector('.tm-story')?.textContent;
  const aFinal = (editionName: string, overrides: Partial<TeamMatch> = {}) =>
    aTeamMatch({
      matchId: `f-${editionName}`,
      editionId: `e-${editionName}`,
      editionName,
      isFinal: true,
      ...overrides,
    });

  it('nomme ses titres, du plus récent au premier', async () => {
    openTeam({
      matches: [
        aFinal('Coupe', { editionDate: '2025-05-01' }),
        aFinal('Ligue de printemps', { editionDate: '2026-05-01' }),
        aFinal('Perdue', { won: false, winnerTeam: 'MAR' }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(story()).toBe('2 titres\u00a0: Ligue de printemps, Coupe.');
  });

  it('dit qu’elle n’a pas encore de titre', async () => {
    openTeam({ matches: [aTeamMatch()] });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(story()).toBe('Pas encore de titre.');
  });

  it('ne dit pas « pas encore » d’une équipe archivée, qui ne jouera plus', async () => {
    openTeam({ archived: true });
    await screen.findByText('Équipe archivée');

    expect(document.querySelector('.tm-story')).toBeNull();
  });

  it('montre le champion que ses joueurs ont le plus joué, pas celui de l’adversaire', async () => {
    const opponent = { team: 'MAR', result: 'loss', champion: 'Ahri' } as const;
    openTeam({
      matches: [
        aTeamMatch({
          performances: [
            aTeamPerformance('Hauban'),
            aTeamPerformance('Amarre', opponent),
            aTeamPerformance('Cabestan', opponent),
          ],
        }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    const splash = document.querySelector('.ak-page-backdrop img');
    expect(splash?.getAttribute('src')).toContain('Ornn');
    expect(splash?.getAttribute('loading')).toBe('eager');
  });

  it('garde le ciel sans image quand elle n’a jamais joué', async () => {
    openTeam();
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(document.querySelector('.ak-page-backdrop.ak-sky')).not.toBeNull();
    expect(document.querySelector('.ak-page-backdrop img')).toBeNull();
  });

  it('ne donne ni nombre de séries ni note moyenne à une équipe neuve', async () => {
    openTeam();
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires0', 'Titres0']);
  });

  const colorOf = () =>
    document.querySelector<HTMLElement>('.tm-banner')?.style.getPropertyValue('--banner-color');

  it('prend la couleur de l’équipe', async () => {
    openTeam({ color: '#3fb8c9' });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(colorOf()).toBe('#3fb8c9');
    expect(document.querySelector('.tm-banner--colored')).not.toBeNull();
  });

  it('garde celle du site pour une équipe sans couleur', async () => {
    openTeam({ color: null });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(colorOf()).toBe('');
    expect(document.querySelector('.tm-banner--colored')).toBeNull();
  });

  it('passe un premier match sans saison pour dire depuis quand elle joue', async () => {
    const before = { matchId: 'm-0', editionId: 'e-0', editionDate: '2024-05-01' };
    openTeam({
      matches: [aTeamMatch(), aTeamMatch({ ...before, seasonId: null, seasonName: null })],
    });

    expect(await screen.findByText('Div 1 · depuis « Saison 3 »')).toBeDefined();
  });
});

describe('le passé d’une équipe qui perd', () => {
  it('reste celui de ses joueurs, pas de ses vainqueurs', async () => {
    openTeam({
      teamColors: [aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' })],
      matches: [
        aTeamMatch({
          won: false,
          winnerTeam: 'MAR',
          performances: [
            aTeamPerformance('Vigie', { result: 'loss' }),
            aTeamPerformance('Amarre', { team: 'MAR', champion: 'Ahri', kills: 20 }),
          ],
        }),
      ],
    });
    const zone = await screen.findByRole('region', { name: 'Les grands moments' });

    expect(zone.textContent).toContain('Vigie avec Ornn, contre Marées');
    expect(document.querySelector('.ak-page-backdrop img')?.getAttribute('src')).toContain('Ornn');
    expect(screen.getByRole('region', { name: 'Anciens joueurs' }).textContent).toContain('Vigie');
    expect(document.body.textContent).not.toContain('Amarre');
  });
});

describe('les grands moments d’une équipe', () => {
  const values = (zone: HTMLElement) =>
    [...zone.querySelectorAll('li')].map((tile) => [
      tile.querySelector('h3')?.textContent,
      tile.querySelector('.ak-highlight-value')?.textContent,
    ]);
  const lost = (nickname: string, overrides = {}) =>
    aTeamPerformance(nickname, { team: 'MAR', result: 'loss', ...overrides });

  it('ne retient que ceux de ses joueurs, avec le nom de l’adversaire', async () => {
    openTeam({
      teamColors: [aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées' })],
      matches: [
        aTeamMatch({
          performances: [aTeamPerformance('Hauban'), lost('Amarre', { kills: 30, assists: 30 })],
        }),
      ],
    });

    const zone = await screen.findByRole('region', { name: 'Les grands moments' });
    expect(values(zone)).toEqual([['La plus belle partie', '3 / 1 / 7']]);
    expect(zone.textContent).toContain('Hauban avec Ornn, contre Marées');
  });

  it('à égalité, garde le premier de tous, même si son match a un plus grand numéro', async () => {
    const past = { matchId: 'm-0', matchNumber: 9, editionId: 'e-0', editionDate: '2025-05-01' };
    openTeam({
      matches: [
        aTeamMatch({ performances: [aTeamPerformance('Hauban')] }),
        aTeamMatch({ ...past, performances: [aTeamPerformance('Vigie')] }),
      ],
    });

    const zone = await screen.findByRole('region', { name: 'Les grands moments' });
    expect(within(zone).getAllByRole('link')[0]?.textContent).toBe('Vigie');
  });

  it('n’a pas de titre sans match', async () => {
    openTeam();
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(screen.queryByRole('region', { name: 'Les grands moments' })).toBeNull();
  });
});

describe('les anciens joueurs d’une équipe', () => {
  const former = async () => {
    const zone = await screen.findByRole('region', { name: 'Anciens joueurs' });
    return within(zone).getAllByRole('listitem');
  };
  const season = (n: number) => ({
    matchId: `m-${String(n)}`,
    editionId: `e-${String(n)}`,
    editionDate: `${String(2023 + n)}-05-01`,
    seasonId: `s-${String(n)}`,
    seasonName: `Saison ${String(n)}`,
  });

  it('donne leur rôle, leurs saisons et leurs parties, sans le roster ni l’adversaire', async () => {
    openTeam({
      roster: [aMember('Hauban')],
      matches: [1, 2].map((n) =>
        aTeamMatch({
          ...season(n),
          performances: [
            aTeamPerformance('Hauban'),
            aTeamPerformance('Vigie', { role: 'SUP' }),
            aTeamPerformance('Amarre', { team: 'MAR', result: 'loss' }),
          ],
        }),
      ),
    });

    const [vigie, ...others] = await former();
    expect(others).toEqual([]);
    expect(vigie?.querySelector('[data-part="name"]')?.textContent).toBe('Vigie');
    expect(vigie?.querySelector('[data-part="role"]')?.textContent).toBe(
      'Support · Saison 1, Saison 2 · 2 parties',
    );
    expect(vigie?.querySelector('a')?.getAttribute('href')).toBe('/player/p-Vigie');
  });

  it('nomme sans lien un joueur archivé', async () => {
    openTeam({
      hiddenPlayerIds: new Set(['p-Vigie']),
      matches: [aTeamMatch({ performances: [aTeamPerformance('Vigie')] })],
    });

    const [vigie] = await former();
    expect(vigie?.textContent).toContain('Vigie');
    expect(vigie?.querySelector('a')).toBeNull();
  });

  it('passe avant ses matchs', async () => {
    openTeam({ matches: [aTeamMatch({ performances: [aTeamPerformance('Vigie')] })] });
    await former();

    const regions = screen.getAllByRole('region').map((zone) => zone.getAttribute('aria-label'));
    expect(regions.slice(-2)).toEqual(['Anciens joueurs', 'Historique']);
  });
});

describe('l’historique d’une équipe', () => {
  const zone = () => screen.findByRole('region', { name: 'Historique' });
  const notes = () =>
    [...document.querySelectorAll('.ak-series .ak-matchup-note')].map((note) => note.textContent);
  /** Une série d'un match, à la date et dans la saison de ce rang ; null : hors saison. */
  const inSeason = (n: number, season: number | null, overrides: Partial<TeamMatch> = {}) =>
    aTeamMatch({
      matchId: `m-${String(n)}`,
      editionId: `e-${String(n)}`,
      editionName: `Ligue ${String(n)}`,
      editionDate: `2025-01-${String(n).padStart(2, '0')}`,
      seasonId: season === null ? null : `s-${String(season)}`,
      seasonName: season === null ? null : `Saison ${String(season)}`,
      ...overrides,
    });

  it('réunit les manches d’une série sur une ligne, qui s’ouvre sur elles et mène à la ligue', async () => {
    openTeam({
      matches: [
        aTeamMatch({ mvp: 'Vigie' }),
        aTeamMatch({ matchId: 'm-2', matchNumber: 2, mvp: 'Hauban' }),
      ],
    });
    const history = within(await zone());

    expect(notes()).toEqual(['Ligue des Phares, Journée 1 · BO3 · MVP Vigie, Hauban']);
    expect(document.querySelector('.ak-score')?.textContent).toBe('2–0');
    fireEvent.click(history.getByRole('button'));

    expect(history.getByText('Manche 2')).toBeDefined();
    const link = history.getByRole('link', { name: 'Voir la série dans Ligue des Phares' });
    expect(link.getAttribute('href')).toBe('/event/e-ligue?match=m-1');
  });

  it('Retour retrouve ouverte la série quittée', async () => {
    openTeam({ matches: [aTeamMatch()] });
    fireEvent.click(within(await zone()).getByRole('button'));
    fireEvent.click(within(await zone()).getByRole('link', { name: /^Voir la série/ }));
    expect(screen.getByTestId('address').textContent).toBe('/event/e-ligue?match=m-1');

    goBack();

    const toggle = within(await zone()).getByRole('button');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('parle d’un match, pas d’une série, quand elle n’en compte qu’un', async () => {
    const series = { id: 's-1', round: null, matchday: 1, bestOf: 1 } as const;
    openTeam({ matches: [aTeamMatch({ series })] });
    fireEvent.click(within(await zone()).getByRole('button'));

    expect(screen.getByRole('link', { name: 'Voir le match dans Ligue des Phares' })).toBeDefined();
  });

  it('garde chaque joueur dans son équipe quand elle passe à gauche', async () => {
    const line = { role: 'TOP', a: aTeamPerformance('Amarre', { result: 'loss' }) } as const;
    openTeam({
      matches: [
        aTeamMatch({
          teamA: 'MAR',
          teamB: 'PHA',
          lines: [{ ...line, b: aTeamPerformance('Vigie') }],
        }),
      ],
    });
    const history = within(await zone());
    fireEvent.click(history.getByRole('button'));

    expect(history.getByRole('table', { name: 'Les Phares · Victoire' }).textContent).toContain(
      'Vigie',
    );
    expect(history.getByRole('table', { name: 'MAR · Défaite' }).textContent).toContain('Amarre');
  });

  it('montre une série inachevée sans vainqueur', async () => {
    const series = { id: 'serie', round: null, matchday: 1, bestOf: 3 } as const;
    openTeam({ matches: [aTeamMatch({ series })] });
    await zone();

    expect(document.querySelector('.ak-series .win')).toBeNull();
    expect(document.querySelector('.ak-score')?.textContent).toBe('1–0');
  });

  it('se filtre par saison, la plus récente d’abord ; le hors saison reste dans « Tout »', async () => {
    openTeam({ matches: [inSeason(1, 1), inSeason(3, 2), inSeason(2, null)] });
    const history = within(await zone());
    expect(history.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Tout',
      'Saison 2',
      'Saison 1',
    ]);
    expect(notes()).toEqual(['Ligue 3', 'Ligue 2', 'Ligue 1'].map((name) => `${name}, Journée 1`));

    fireEvent.click(history.getByRole('tab', { name: 'Saison 1' }));

    expect(notes()).toEqual(['Ligue 1, Journée 1']);
    expect(screen.getByTestId('address').textContent).toBe('/team/t-1?season=s-1');
  });

  it('n’a pas d’onglet pour une seule saison', async () => {
    openTeam({ matches: [inSeason(1, 1), inSeason(2, 1)] });

    expect(within(await zone()).queryByRole('tab')).toBeNull();
  });

  it('donne huit séries par page, et revient à la première quand on change de saison', async () => {
    openTeam({
      matches: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => inSeason(n, n === 1 ? 1 : 2)),
    });
    const history = within(await zone());
    expect(notes()).toHaveLength(8);

    fireEvent.click(history.getByRole('button', { name: 'Suivant' }));

    expect(notes()).toEqual(['Ligue 2, Journée 1', 'Ligue 1, Journée 1']);
    expect(document.activeElement).toBe(
      history.getByRole('list', { name: 'Séries, page 2 sur 2' }),
    );
    fireEvent.click(history.getByRole('tab', { name: 'Saison 2' }));

    expect(notes()[0]).toBe('Ligue 10, Journée 1');
  });

  it('ne donne le palier d’un joueur que pour la saison active', async () => {
    const lines = [{ role: 'TOP', a: aTeamPerformance('Vigie'), b: null }] as const;
    openTeam({
      tiers: new Map([['p-Vigie', 'gold']]),
      matches: [inSeason(2, 3, { lines }), inSeason(1, 2, { lines })],
    });
    await zone();

    const isGold = [...document.querySelectorAll('.ak-series .ak-avatar')].map((avatar) =>
      avatar.className.includes('gold'),
    );
    expect(isGold).toEqual([true, false]);
  });
});

describe('la barre des sections d’une équipe', () => {
  const matches = [aTeamMatch({ performances: [aTeamPerformance('Vigie')] })];
  const bar = () => screen.queryByRole('navigation', { name: 'Dans cette page' });

  it('nomme ses trois sections, chacune à sa place dans la page', async () => {
    openTeam({ matches, roster: [aMember('Banc', { status: 'sub' })] });
    await screen.findByRole('region', { name: 'Historique' });

    const labels = [...(bar()?.querySelectorAll('button') ?? [])].map((b) => b.textContent);
    expect(labels).toEqual(['Moments', 'Remplaçants', 'Historique']);
    const targets = [...document.querySelectorAll('.ak-jump-target')].map(({ id }) => id);
    expect(targets).toEqual(['moments', 'bench', 'history']);
  });

  it('ne paraît pas pour deux sections', async () => {
    openTeam({ matches });
    await screen.findByRole('region', { name: 'Historique' });

    expect(bar()).toBeNull();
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
      '/event/e-ligue',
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

  it.each([
    ['en tête', [aTeamMatch()], 'En tête de Ligue D1 #3.'],
    ['ailleurs', league.matches, 'Actuellement 3e de Ligue D1 #3.'],
    ['sans série jouée', [], ''],
  ])('dit dans la bannière où elle en est : %s', async (_case, matches, expected) => {
    openTeam({ league: { ...league, matches } });
    await screen.findByRole('region', { name: 'Classement de la ligue' });

    expect(document.querySelector('.tm-story')?.textContent).toBe(
      ['Pas encore de titre.', expected].filter(Boolean).join(' '),
    );
  });

  it('dit qu’elle partage la première place', async () => {
    const other = aTeamMatch({
      matchId: 'm-2',
      matchNumber: 2,
      teamA: 'MAR',
      teamB: 'BRI',
      winnerTeam: 'MAR',
    });
    const beaten = aTeamMatch({ teamA: 'PHA', teamB: 'BRI', winnerTeam: 'PHA' });
    openTeam({ league: { ...league, matches: [beaten, other] } });
    await screen.findByRole('region', { name: 'Classement de la ligue' });

    expect(document.querySelector('.tm-story')?.textContent).toContain(
      'À égalité en tête de Ligue D1 #3.',
    );
  });

  it('annonce sa prochaine série dans la bannière', async () => {
    openTeam({ league });

    expect(
      await screen.findByText(/^Prochaine série\s: ven\. 18 déc\., 21:00, contre Marées$/),
    ).toBeDefined();
  });

  it('n’annonce pas une série dont le jour est passé', async () => {
    const past = aScheduledMatch({ startsAt: '2026-12-10T20:00:00.000Z' });
    openTeam({ league: { ...league, scheduledMatches: [past] } });
    await screen.findByRole('region', { name: 'Classement de la ligue' });

    expect(screen.queryByText(/^Prochaine série/)).toBeNull();
  });

  it('sans ligue en cours, ni classement ni match à venir', async () => {
    openTeam();

    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });
    expect(screen.queryByRole('region', { name: 'Classement de la ligue' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Matchs à venir' })).toBeNull();
  });
});
