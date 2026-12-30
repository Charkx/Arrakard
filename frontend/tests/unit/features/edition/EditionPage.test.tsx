import { OFFICIAL_SCORING } from '@arrakis/backend/domain';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  toMatches,
  type EditionHeader,
  type EditionPageData,
  type MatchPlayerRow,
  type StandingRow,
} from '#src/features/edition/edition.ts';
import { EditionBanner } from '#src/shared/banner/EditionBanner.tsx';
import type { TeamWithColor } from '#src/shared/identity/team-colors.ts';
import { aProfile, openSite, type SiteData } from '#support/render.tsx';
import {
  aHistorySeries,
  aPermanentTeam,
  aScheduledMatch,
  aSeasonCard,
} from '#support/site-data.ts';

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
      startTime: null,
      subtitle: null,
      streamed: false,
      capacity: null,
      seasonId: 's-3',
      seasonName: 'Saison 3',
      seasonClosed: false,
      arrakisWon: null,
      location: null,
      description: null,
      url: null,
      bannerPattern: null,
      eventMvp: null,
      closedAt: null,
      hasPublishedResults: false,
      hasPublishedFinal: false,
      scoring: OFFICIAL_SCORING,
    },
    standings: [],
    matches: [],
    scheduledMatches: [],
    participants: [],
    eventMvpProfileId: null,
    topRiser: null,
    lastRecapId: null,
    cards: [],
    teamColors: [],
    ...overrides,
  };
}

/** Ouvre la page d'une édition dont l'en-tête et les données sont précisés. */
function openEdition(
  header: Partial<EditionHeader>,
  data: Partial<EditionPageData> = {},
  query = '',
  site: SiteData = {},
) {
  const base = anEdition();
  return openSite(`/event/e-1${query}`, {
    ...site,
    editions: { 'e-1': { ...base, ...data, edition: { ...base.edition, ...header } } },
  });
}

/** Les chiffres clés affichés : leur libellé et leur valeur. */
const figures = () =>
  [...document.querySelectorAll('.ak-key-figure')].map((figure) => [
    figure.querySelector('dt')?.textContent,
    figure.querySelector('dd')?.textContent,
  ]);

/** La seule ligne de l'onglet Matchs. */
async function theMatch() {
  await screen.findByRole('tab', { name: /^(Matchs|Journées)$/ });
  const [match, ...others] = document.querySelectorAll<HTMLElement>('.ev-match');
  if (!match || others.length > 0) throw new Error('Une seule ligne est attendue.');
  return match;
}

/** Ce qu'écrit chaque ligne d'un tableau de manche, case par case. */
const linesOf = (table: HTMLElement) =>
  [...table.querySelectorAll('tbody tr')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent),
  );

const tabs = () => screen.queryAllByRole('tab').map((tab) => tab.textContent);

describe('la page d’une édition', () => {
  it('s’ouvre depuis l’historique d’un joueur', async () => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aProfile(), matches: [] } },
      histories: { 'p-lanterne': [aHistorySeries()] },
      editions: { 'e-1': anEdition() },
    });

    fireEvent.click(await screen.findByRole('button', { name: /Noxus/ }));
    fireEvent.click(screen.getByRole('link', { name: /^Voir le match/ }));

    expect(screen.getByTestId('address').textContent).toBe('/event/e-1?match=m-1');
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
    openEdition(
      { type: 'inhouse' },
      {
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
      },
    );

    fireEvent.click(await screen.findByRole('tab', { name: 'Classement' }));
    const table = screen.getByRole('table', { name: 'Classement de soirée' });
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

  it.each([
    ['league_div2', 'Classement des joueurs', /^Ces points font le classement des joueurs\./],
    ['inhouse', 'Classement de soirée', /^Ces points font le classement de soirée\./],
    ['tournament', 'Classement de soirée', /^Ces points font le classement de soirée\./],
  ] as const)(
    'nomme le classement individuel selon son type, au Classement comme au Format : %s',
    async (type, name, intro) => {
      openEdition({ type }, { standings: [aStanding()] });

      fireEvent.click(await screen.findByRole('tab', { name: 'Classement' }));
      expect(screen.getByRole('region', { name })).toBeDefined();
      expect(screen.getByRole('table', { name })).toBeDefined();
      fireEvent.click(screen.getByRole('tab', { name: 'Format' }));
      expect(screen.getByText(intro)).toBeDefined();
    },
  );

  it('déplie, pour chaque match, ses cinq lignes de rôle, les champions, les K/D/A et la durée', async () => {
    openEdition({ type: 'inhouse' }, { matches: toMatches(aFullMatch(1, { mvp: 'Phare MID' })) });

    const match = await theMatch();
    const game = match.querySelector('.ev-game');
    expect(match.querySelector('.ak-matchup-note')?.textContent).toBe('31 min · MVP Phare MID');
    expect(game?.closest('[hidden]')).not.toBeNull();

    fireEvent.click(within(match).getByRole('button', { expanded: false }));

    expect(game?.closest('[hidden]')).toBeNull();
    const won = screen.getByRole('table', { name: 'PHA · Victoire' });
    const lost = screen.getByRole('table', { name: 'MAR · Défaite' });
    expect(
      [...won.querySelectorAll('.ak-role-icon')].map((icon) => icon.getAttribute('aria-label')),
    ).toEqual(['Top', 'Jungle', 'Mid', 'ADC', 'Support']);
    expect(linesOf(won)[0]).toEqual(['', '', 'PTPhare TOP', '3/1/7', '10,0']);
    expect(linesOf(lost)[0]).toEqual(['', '', 'MTMarée TOP', '3/1/7', '10,0']);
    expect(document.querySelectorAll('img[alt="Ornn"]')).toHaveLength(5);
  });

  it('montre l’or de chaque joueur quand la base le donne', async () => {
    openEdition({ type: 'inhouse' }, { matches: toMatches(aFullMatch(1, { gold: 9240 })) });

    fireEvent.click(within(await theMatch()).getByRole('button', { expanded: false }));

    const won = screen.getByRole('table', { name: 'PHA · Victoire' });
    expect(linesOf(won)[0]?.at(-1)).toBe('9,2\u00a0k');
  });

  describe('une série', () => {
    const series = { id: 's-1', round: 'winnerFinal', matchday: null, bestOf: 5 } as const;
    const games = (winners: readonly string[], overrides: Partial<MatchPlayerRow> = {}) =>
      toMatches(
        winners.flatMap((winnerTeam, i) =>
          aFullMatch(i + 1, { winnerTeam, mvp: 'Phare MID', series, ...overrides }),
        ),
      );

    it('tient en une ligne : son score, son tour, son format et ses MVP', async () => {
      openEdition({ type: 'tournament' }, { matches: games(['PHA', 'MAR', 'PHA', 'PHA']) });

      const row = await theMatch();

      expect(row.querySelector('.ak-score')?.textContent).toBe('3–1');
      expect(row.querySelector('.ak-matchup-note')?.textContent).toBe(
        'Finale winner · BO5 · MVP Phare MID',
      );
    });

    it('s’ouvre sur ses manches, avec les dix joueurs de chacune, et se referme', async () => {
      openEdition({ type: 'lan' }, { matches: games(['PHA', 'MAR']) });
      const toggle = within(await theMatch()).getByRole('button', { name: /PHA.*1–1.*MAR/ });

      fireEvent.click(toggle);

      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect([...document.querySelectorAll('.ev-game-head')].map((p) => p.textContent)).toEqual([
        'Manche 1 31 min · MVP Phare MID',
        'Manche 2 31 min · MVP Phare MID',
      ]);
      const tables = screen.getAllByRole('table');
      expect(tables).toHaveLength(4);
      expect(tables.map((table) => within(table).getAllByRole('link').length)).toEqual([
        5, 5, 5, 5,
      ]);

      fireEvent.click(toggle);

      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(screen.queryAllByRole('table')).toEqual([]);
    });

    it('s’ouvre et vient à l’écran quand l’adresse la désigne par une de ses manches', async () => {
      const shown = vi.spyOn(Element.prototype, 'scrollIntoView');
      const matches = [
        ...games(['PHA', 'PHA', 'PHA']),
        ...toMatches(aFullMatch(9, { series: { ...series, id: 's-2', round: 'grandFinal' } })),
      ];
      openEdition({ type: 'tournament' }, { matches }, '?match=m2');

      await waitFor(() => {
        expect(shown).toHaveBeenCalledTimes(1);
      });

      const toggles = [...document.querySelectorAll('.ev-match-toggle')];
      expect(toggles.map((toggle) => toggle.getAttribute('aria-expanded'))).toEqual([
        'true',
        'false',
      ]);
      expect(shown.mock.contexts[0]).toBe(document.querySelector('.ev-match'));
    });

    it('se range à part des journées d’une ligue, sous « Phase finale »', async () => {
      openEdition(
        { type: 'league_div1' },
        { matches: [...toMatches(aFullMatch(9, { matchday: 1 })), ...games(['PHA'])] },
      );

      const finals = await screen.findByRole('region', { name: 'Phase finale' });

      expect(finals.querySelectorAll('.ev-match')).toHaveLength(1);
      expect(screen.getByRole('region', { name: 'Journée 1' })).toBeDefined();
    });

    it('se lit aussi en anglais', async () => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
      openEdition({ type: 'lan' }, { matches: games(['PHA', 'MAR']) });

      fireEvent.click(await screen.findByRole('button', { name: /Upper bracket final · BO5/ }));

      expect(screen.getAllByText('Game 1')).toHaveLength(1);
      expect(screen.getAllByRole('table', { name: 'PHA · Win' })).toHaveLength(1);
    });
  });

  it('un joueur garde un avatar neutre s’il n’a pas de note cette saison', async () => {
    openEdition(
      { type: 'league_div1' },
      {
        matches: toMatches(aFullMatch(1)),
        cards: [aSeasonCard({ playerId: 'p-A0', tier: 'gold' })],
      },
    );
    fireEvent.click(within(await theMatch()).getByRole('button', { expanded: false }));

    const [rated, unrated] = document.querySelectorAll('.ev-game .ak-avatar');

    expect(rated?.className).toContain('ak-avatar--gold');
    expect(unrated?.className).toContain('ak-avatar--unrated');
  });

  it('montre d’un match ses écus, son score, son MVP, et nomme le vainqueur sans s’en remettre à la couleur', async () => {
    openEdition(
      { type: 'inhouse' },
      { matches: toMatches(aFullMatch(1, { winnerTeam: 'MAR', mvp: 'Marée MID' })) },
    );

    const row = await theMatch();
    expect([...row.querySelectorAll('.ak-crest')].map((c) => c.textContent)).toEqual([
      'PHA',
      'MAR',
    ]);
    expect(row.querySelector('.ak-score')?.textContent).toBe('0–1');
    expect(row.querySelector('.ak-side.win')?.textContent).toContain('MAR (vainqueur)');
    expect(within(row).getAllByText('(vainqueur)')).toHaveLength(1);
    expect(row.querySelector('.ak-matchup-note')?.textContent).toBe('31 min · MVP Marée MID');
  });

  describe('les équipes d’un match', () => {
    const permanent = [
      aPermanentTeam({ id: 't-1', tag: 'PHA', name: 'Les Phares' }),
      aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées', archived: true }),
    ];
    const open = (type: EditionHeader['type']) => {
      openEdition({ type }, { matches: toMatches(aFullMatch(1)), teamColors: permanent });
      return theMatch();
    };

    it('permanentes, mènent à leur page, même archivées', async () => {
      const match = await open('league_div1');
      const links = within(match).getAllByRole('link');
      expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
        ['PHA', '/team/t-1'],
        ['MAR', '/team/t-2'],
      ]);

      fireEvent.click(within(match).getByRole('link', { name: 'MAR' }));

      expect(screen.getByTestId('address').textContent).toBe('/team/t-2');
    });

    it('ne sont pas dans le bouton qui déplie le match, et le nomment', async () => {
      const match = await open('league_div1');

      const toggle = within(match).getByRole('button', { name: /PHA.*1–0.*MAR/ });
      expect(toggle.querySelector('a')).toBeNull();
      expect(document.querySelector('a a, button a, summary a')).toBeNull();
    });

    it.each(['inhouse', 'lan'] as const)(
      'formées pour un soir (%s), restent du texte',
      async (type) => {
        const match = await open(type);

        expect(within(match).queryAllByRole('link')).toEqual([]);
        expect(match.querySelector('.ak-side-name')?.textContent).toContain('PHA');
      },
    );
  });

  it('regroupe les manches de la finale en une ligne, avec leur score et leurs MVP', async () => {
    openEdition(
      { type: 'inhouse' },
      {
        matches: toMatches([
          ...aFullMatch(1, { isFinal: true, mvp: 'Phare TOP' }),
          ...aFullMatch(2, { isFinal: true, mvp: 'Marée MID', winnerTeam: 'MAR' }),
          ...aFullMatch(3, { isFinal: true, mvp: 'Phare TOP' }),
        ]),
      },
    );

    const row = await theMatch();
    expect(row.querySelector('.ak-score')?.textContent).toBe('2–1');
    expect(row.querySelector('.ak-matchup-note')?.textContent).toBe(
      'Finale · BO3 · MVP Phare TOP, Marée MID',
    );
    expect(row.querySelectorAll('.ev-game')).toHaveLength(3);
  });

  it('groupe les matchs d’une ligue par journée, dans l’ordre', async () => {
    openEdition(
      { type: 'league_div1' },
      {
        matches: toMatches([
          ...aFullMatch(1, { matchday: 2 }),
          ...aFullMatch(2, { matchday: 1 }),
          ...aFullMatch(3, { matchday: 2, isFinal: true }),
        ]),
      },
    );

    const days = await screen.findAllByRole('region', { name: /Journée|Phase finale/ });
    expect(
      days.map((day) => [
        within(day).getByRole('heading', { level: 2 }).textContent,
        [...day.querySelectorAll('.ak-matchup-note')].map((note) => note.textContent),
      ]),
    ).toEqual([
      ['Journée 1', ['Journée 1']],
      ['Journée 2', ['Journée 2']],
      ['Phase finale', ['Grande finale']],
    ]);
  });

  it('garde l’onglet choisi dans l’adresse', async () => {
    openEdition(
      { type: 'inhouse' },
      { matches: toMatches(aFullMatch(1)), standings: [aStanding()] },
    );

    await screen.findByRole('tab', { name: 'Matchs', selected: true });
    for (const [name, id] of [
      ['Classement', 'standings'],
      ['Équipes du soir', 'teams'],
      ['Format', 'format'],
    ] as const) {
      fireEvent.click(screen.getByRole('tab', { name }));
      expect(screen.getByTestId('address').textContent).toBe(`/event/e-1?tab=${id}`);
    }
    fireEvent.click(screen.getByRole('tab', { name: 'Matchs' }));
    expect(screen.getByTestId('address').textContent).toBe('/event/e-1');
  });

  it.each([
    ['inhouse', ['Matchs', 'Classement', 'Équipes du soir', 'Format']],
    ['tournament', ['Matchs', 'Classement', 'Équipes', 'Format']],
    ['league_div2', ['Journées', 'Classement', 'Équipes', 'Format']],
  ] as const)('nomme ses onglets selon son type : %s', async (type, expected) => {
    openEdition({ type }, { matches: toMatches(aFullMatch(1)), standings: [aStanding()] });

    await screen.findAllByRole('tab');
    expect(tabs()).toEqual(expected);
  });

  it('montre chaque équipe avec son écu, et ses joueurs : rôle, lien, note de la saison', async () => {
    openEdition(
      { type: 'inhouse' },
      {
        matches: toMatches(aFullMatch(1)),
        cards: [aSeasonCard({ playerId: 'p-B0', rating: 91, tier: 'elite' })],
      },
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Équipes du soir' }));

    const teams = within(screen.getByRole('tabpanel')).getAllByRole('region');
    expect(
      teams.map((team) => [
        within(team).getByRole('heading', { level: 2 }).textContent,
        team.querySelector('.ak-crest')?.textContent,
        within(team).getAllByRole('listitem').length,
      ]),
    ).toEqual([
      ['MAR', 'MAR', 5],
      ['PHA', 'PHA', 5],
    ]);
    const [top, jungle] = within(teams[0] ?? document.body).getAllByRole('listitem');
    expect(top?.textContent).toBe('TopMarée TOPNote 91');
    expect(top?.querySelector('a')?.getAttribute('href')).toBe('/player/p-B0');
    expect(jungle?.textContent).toBe('JungleMarée JGL');
  });

  it('écrit le barème de l’édition, une ligne par règle', async () => {
    openEdition(
      {
        scoring: { win: 7, loss: -1, kill: 3, assist: 2, death: -3, mvpEvent: 1000, mvpMatch: 0 },
      },
      { matches: toMatches(aFullMatch(1)) },
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Format' }));

    const panel = screen.getByRole('tabpanel');
    const rules = [...panel.querySelectorAll('dt')].map((rule) => [
      rule.textContent,
      rule.nextElementSibling?.textContent.replace(/\s/g, ' '),
    ]);
    expect(rules).toEqual([
      ['Victoire', '+7 points'],
      ['Défaite', '-1 point'],
      ['Kill', '+3 points'],
      ['Assist', '+2 points'],
      ['Mort', '-3 points'],
      ['MVP de soirée', '+1 000 points'],
      ['MVP de match', '0 point'],
    ]);
  });

  it('cache l’onglet Format tant que la base en ligne ne donne pas le barème', async () => {
    openEdition({ scoring: null }, { matches: toMatches(aFullMatch(1)) });

    await screen.findAllByRole('tab');
    expect(tabs()).toEqual(['Journées', 'Classement', 'Équipes']);
  });

  it('montre les participants d’un événement externe, qui n’a ni match ni onglet', async () => {
    openEdition(
      { type: 'external_event', location: 'Lyon' },
      {
        participants: [
          { playerId: 'a', nickname: 'Amarre' },
          { playerId: 's', nickname: 'Sextant' },
        ],
      },
    );

    expect(await screen.findByRole('heading', { level: 2, name: 'Participants' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Amarre' })).toBeDefined();
    expect(screen.getByText(/Lyon/)).toBeDefined();
    expect(tabs()).toEqual([]);
    expect(screen.queryByText(/Aucun match/)).toBeNull();
  });

  describe('les participants d’un événement externe', () => {
    const PARTICIPANTS = [
      { playerId: 'a', nickname: 'Amarre' },
      { playerId: 's', nickname: 'Sextant' },
    ];
    const open = async (data: Partial<EditionPageData>) => {
      openEdition({ type: 'external_lan' }, { participants: PARTICIPANTS, ...data });
      return screen.findByRole('region', { name: 'Participants' });
    };
    const linksOf = (region: HTMLElement) =>
      within(region)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));

    it('s’affichent en cartes, avec leur note et leur rôle, qui mènent à leur profil', async () => {
      const region = await open({
        cards: [
          aSeasonCard({ playerId: 's', rating: 91, tier: 'elite', role: 'SUP' }),
          aSeasonCard({ playerId: 'a', rating: 82, tier: 'gold', role: 'MID' }),
          aSeasonCard({ playerId: 'absent', rating: 70 }),
        ],
      });

      const cards = [...region.querySelectorAll('.pch-frame')].map((card) => card.textContent);
      expect(cards).toHaveLength(2);
      expect(cards[0]).toMatch(/82.*MID/);
      expect(cards[1]).toMatch(/91.*SUP/);
      expect(linksOf(region)).toEqual(['/player/a', '/player/s']);
    });

    it('gardent une tuile à leur nom, qui mène à leur profil, s’ils n’ont pas de note', async () => {
      const region = await open({ cards: [aSeasonCard({ playerId: 'a' })] });

      expect(region.querySelectorAll('.pch-frame')).toHaveLength(1);
      expect(region.querySelectorAll('.ak-tile')).toHaveLength(1);
      expect(within(region).getByRole('link', { name: 'Sextant' }).getAttribute('href')).toBe(
        '/player/s',
      );
    });

    it('sont tous en tuiles, sans parler d’un échec, si l’événement est hors saison', async () => {
      const region = await open({ cards: [] });

      expect(region.querySelectorAll('.ak-tile')).toHaveLength(2);
      expect(region.textContent).not.toContain('Les notes');
      expect(linksOf(region)).toEqual(['/player/a', '/player/s']);
    });

    it('sont tous en tuiles si les notes n’ont pas pu être lues, et la page le dit', async () => {
      const region = await open({ cards: null });

      expect(region.textContent).toContain('Les notes n’ont pas pu être chargées.');
      expect(region.querySelectorAll('.ak-tile')).toHaveLength(2);
      expect(linksOf(region)).toEqual(['/player/a', '/player/s']);
    });

    it('ne parlent pas des notes quand il n’y a personne', async () => {
      const region = await open({ participants: [], cards: null });

      expect(region.textContent).toContain('Aucun participant enregistré pour cet événement.');
      expect(region.textContent).not.toContain('Les notes');
    });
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
    openEdition(
      { streamed: true },
      { matches: toMatches(aFullMatch(1)), standings: [aStanding()] },
    );

    expect(await screen.findByText('League · Division 1')).toBeDefined();
    expect(screen.getByText('Streamed on Twitch')).toBeDefined();
    expect(screen.getByText('(winner)')).toBeDefined();
    fireEvent.click(screen.getByRole('tab', { name: 'Standings' }));
    expect(screen.getByRole('table', { name: 'Player standings' })).toBeDefined();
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

  it.each([
    ['2026-02-16', 'fr-FR', 'Demain'],
    ['2026-02-20', 'fr-FR', 'Dans 5 jours'],
    ['2026-02-16', 'en-GB', 'Tomorrow'],
    ['2026-02-20', 'en-GB', 'In 5 days'],
  ])('compte les jours avant une édition à venir : %s, %s', async (date, language, label) => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
    openEdition({ date });

    expect(await screen.findByText(label)).toBeDefined();
  });

  it('compte au jour de Paris, déjà le lendemain tard le soir', async () => {
    vi.setSystemTime(new Date('2026-02-15T23:30:00Z'));
    openEdition({ date: '2026-02-17' });

    expect(await screen.findByText('Demain')).toBeDefined();
  });

  describe('avec une heure de début', () => {
    beforeEach(() => {
      vi.stubEnv('TZ', 'Europe/Paris');
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });
    const TODAY = { type: 'inhouse', date: '2026-02-15', startTime: '20:30' } as const;
    const about = () => document.querySelector('.ev-about')?.textContent;
    const countdown = () => document.querySelector('.ev-countdown')?.textContent;

    it('l’écrit après la date, et compte encore les jours avant le jour même', async () => {
      openEdition({ date: '2026-02-20', startTime: '20:30', subtitle: 'Nuit des lanternes' });

      await screen.findByText('Dans 5 jours');
      expect(about()).toBe('vendredi 20 février 2026 à 20:30 · Nuit des lanternes');
    });

    it('dit à un visiteur d’un autre fuseau que c’est l’heure de Paris', async () => {
      vi.stubEnv('TZ', 'America/Montreal');
      openEdition({ date: '2026-02-20', startTime: '20:30' });

      await screen.findByText('Dans 5 jours');
      expect(about()).toBe('vendredi 20 février 2026 à 20:30 (heure de Paris)');
    });

    it.each([
      ['compte les heures', '2026-02-15T16:30:00Z', 'Dans 3 heures'],
      ['puis les minutes', '2026-02-15T19:18:00Z', 'Dans 12 minutes'],
      ['et dit « Aujourd’hui » une fois l’heure passée', '2026-02-15T19:30:00Z', 'Aujourd’hui'],
    ])('le jour même, %s, sans changer de statut', async (_case, now, label) => {
      vi.setSystemTime(new Date(now));
      openEdition(TODAY);

      expect(await screen.findByText(label)).toBeDefined();
      expect(countdown()).toBe(label);
      expect(screen.getByText('En cours')).toBeDefined();
      expect(about()).toBe('15 février 2026 à 20:30');
    });

    it('change de statut en même temps que le compte à rebours, si minuit passe page ouverte', async () => {
      // L'horloge est figée, pas les minuteries : à ces deux heures, le réveil suivant est dans
      // 300 ms, même s'il est posé après le changement d'heure.
      vi.setSystemTime(new Date('2026-02-14T22:59:59.700Z'));
      openEdition(TODAY);
      await screen.findByText('Inscriptions ouvertes');
      expect(countdown()).toBe('Demain');

      vi.setSystemTime(new Date('2026-02-14T23:00:59.700Z'));

      expect(await screen.findByText('Dans 20 heures')).toBeDefined();
      expect(screen.getByText('En cours')).toBeDefined();
    });

    it('n’a plus de compte à rebours dès ses premiers résultats', async () => {
      openEdition({ ...TODAY, hasPublishedResults: true });

      await screen.findByText('En cours');
      expect(countdown()).toBeUndefined();
    });

    it('ne la montre plus le lendemain', async () => {
      vi.setSystemTime(new Date('2026-02-16T09:00:00Z'));
      openEdition(TODAY);

      await screen.findByText('En cours');
      expect(about()).toBe('15 février 2026');
      expect(countdown()).toBeUndefined();
    });
  });

  it('n’a ni onglet ni message avant ses matchs, quand elle est à venir', async () => {
    openEdition({ date: '2026-03-01' });

    await screen.findByText('À venir');
    expect(tabs()).toEqual([]);
    expect(screen.queryByText(/Aucun match/)).toBeNull();
    expect(figures()).toEqual([]);
  });

  it('ne montre que l’en-tête d’un événement externe à venir sans participant', async () => {
    openEdition({ type: 'external_lan', date: '2026-03-01' });

    await screen.findByText('Dans 14 jours');
    expect(screen.queryByRole('heading', { name: 'Participants' })).toBeNull();
    expect(screen.queryByText(/Aucun participant/)).toBeNull();
  });

  it.each([
    [
      'à venir, avec ses participants',
      '2026-03-01',
      [{ playerId: 'a', nickname: 'Amarre' }],
      'Amarre',
    ],
    [
      'passé, sans participant',
      '2026-02-09',
      [],
      'Aucun participant enregistré pour cet événement.',
    ],
  ])(
    'garde le bloc Participants d’un événement externe %s',
    async (_case, date, participants, shown) => {
      openEdition({ type: 'external_lan', date }, { participants });

      expect(await screen.findByRole('heading', { name: 'Participants' })).toBeDefined();
      expect(screen.getByText(shown)).toBeDefined();
    },
  );

  it('dit qu’aucun match n’est publié quand elle est en cours, sans compte à rebours', async () => {
    openEdition({});

    expect(await screen.findByText('Aucun match publié pour cette édition.')).toBeDefined();
    expect(tabs()).toEqual([]);
    expect(document.querySelector('.ev-countdown')).toBeNull();
  });

  it('résume une édition terminée : vainqueur, finale, MVP, plus grosse progression', async () => {
    openEdition(
      { hasPublishedResults: true, hasPublishedFinal: true, eventMvp: 'Phare MID' },
      {
        matches: toMatches([
          ...aFullMatch(1, { isFinal: true, winnerTeam: 'MAR' }),
          ...aFullMatch(2, { isFinal: true, winnerTeam: 'MAR' }),
        ]),
        topRiser: { profileId: null, nickname: 'Marée TOP', gain: 14 },
      },
    );

    await screen.findByText('Terminée');
    expect(figures()).toEqual([
      ['Vainqueur', 'MAR'],
      ['Finale', 'MAR 2–0 PHA'],
      ['MVP', 'Phare MID'],
      ['Plus grosse progression', 'Marée TOP +14'],
    ]);
    expect(screen.getByText('9 février 2026 · 2 équipes, 10 joueurs')).toBeDefined();
  });

  describe('l’équipe championne', () => {
    const champions = () => screen.queryByRole('region', { name: /L’équipe championne/ });
    const playersOf = (region: HTMLElement | null) =>
      [...(region?.querySelectorAll('a') ?? [])].map((link) => link.getAttribute('href'));
    const final = { hasPublishedResults: true, hasPublishedFinal: true };

    it('se montre en cinq cartes de la saison de l’édition, de TOP à SUP', async () => {
      openEdition(final, {
        matches: toMatches([
          ...aFullMatch(1, { isFinal: true }),
          ...aFullMatch(2, { isFinal: true, winnerTeam: 'MAR' }),
        ]),
        cards: ROLES.map((_, line) =>
          aSeasonCard({ playerId: `p-B${String(line)}`, rating: 80 + line, tier: 'gold' }),
        ),
      });

      await screen.findByText('Terminée');
      const region = champions();
      expect(region?.querySelector('h2')?.textContent).toBe('L’équipe championne · MAR');
      expect(playersOf(region)).toEqual(ROLES.map((_, line) => `/player/p-B${String(line)}`));
      const cards = [...(region?.querySelectorAll('.pch-frame') ?? [])];
      expect(cards).toHaveLength(5);
      expect(cards.map((card) => card.textContent)).toEqual(
        ROLES.map((_, line) => expect.stringContaining(String(80 + line)) as string),
      );
    });

    it('nomme sans note les joueurs qui n’en ont pas dans cette saison', async () => {
      openEdition(final, { matches: toMatches(aFullMatch(1, { isFinal: true })) });

      await screen.findByText('Terminée');
      const region = champions();
      expect(region?.querySelectorAll('.pch-frame')).toHaveLength(0);
      expect(region?.querySelectorAll('.ak-avatar--unrated')).toHaveLength(5);
      expect(playersOf(region)).toHaveLength(5);
    });

    it('garde à sa place un joueur sans carte, entre celles des autres', async () => {
      openEdition(final, {
        matches: toMatches(aFullMatch(1, { isFinal: true, winnerTeam: 'MAR' })),
        // Le jungler n'a pas de carte : archivé, par exemple.
        cards: [0, 2, 3, 4].map((line) => aSeasonCard({ playerId: `p-B${String(line)}` })),
      });

      await screen.findByText('Terminée');
      const region = champions();
      expect(playersOf(region)).toEqual(ROLES.map((_, line) => `/player/p-B${String(line)}`));
      expect(region?.querySelectorAll('ul')).toHaveLength(1);
      expect(region?.querySelectorAll('.ak-tile')).toHaveLength(1);
    });

    it('dit que les notes n’ont pas pu être lues, et garde les noms et les rôles', async () => {
      openEdition(final, { matches: toMatches(aFullMatch(1, { isFinal: true })), cards: null });

      await screen.findByText('Terminée');
      const region = champions();
      expect(region?.textContent).toContain('Les notes n’ont pas pu être chargées.');
      expect(playersOf(region)).toHaveLength(5);
      expect(region?.textContent).toContain('Jungle');

      fireEvent.click(screen.getByRole('tab', { name: 'Équipes' }));
      const panel = screen.getByRole('tabpanel');
      expect(panel.textContent).toContain('Les notes n’ont pas pu être chargées.');
    });

    it.each([
      ['terminée sans finale', { closedAt: '2026-02-10T20:00:00Z' }, 'Terminée'],
      [
        'd’une saison clôturée, sans finale',
        { type: 'league_div1' as const, hasPublishedResults: true, seasonClosed: true },
        'Terminée',
      ],
      ['en cours', { hasPublishedResults: true }, 'En cours'],
    ])('ne paraît pas pour une édition %s', async (_case, header, status) => {
      openEdition(header, { matches: toMatches(aFullMatch(1)) });

      await screen.findByText(status);
      expect(champions()).toBeNull();
      expect(screen.queryByText('Vainqueur')).toBeNull();
    });

    it('ne paraît pas pour un événement externe gagné', async () => {
      openEdition({ type: 'external_lan', arrakisWon: true });

      await screen.findByText('Terminée');
      expect(champions()).toBeNull();
    });
  });

  describe('les liens', () => {
    const summary = {
      eventMvpProfileId: 'p-phare',
      topRiser: { profileId: 'p-maree', nickname: 'Marée TOP', gain: 14 },
    };
    const linksIn = (selector: string) =>
      [...document.querySelectorAll(`${selector} a`)].map((link) => [
        link.textContent,
        link.getAttribute('href'),
      ]);
    const over = { closedAt: '2026-02-10T20:00:00Z', eventMvp: 'Phare MID' };

    it('mènent du MVP et de la plus grosse progression à leur profil', async () => {
      openEdition(over, summary);

      await screen.findByText('Terminée');
      expect(linksIn('.ev-figures')).toEqual([
        ['Phare MID', '/player/p-phare'],
        ['Marée TOP', '/player/p-maree'],
      ]);
    });

    it('laissent en texte le nom d’un joueur sans profil', async () => {
      openEdition(over, {
        eventMvpProfileId: null,
        topRiser: { ...summary.topRiser, profileId: null },
      });

      await screen.findByText('Terminée');
      expect(figures()).toEqual([
        ['MVP', 'Phare MID'],
        ['Plus grosse progression', 'Marée TOP +14'],
      ]);
      expect(linksIn('.ev-figures')).toEqual([]);
    });

    it.each([
      ['terminée', over, 'Terminée'],
      ['en cours', { hasPublishedResults: true }, 'En cours'],
    ])('mènent d’une édition %s à son dernier récap', async (_case, header, status) => {
      openEdition(header, { lastRecapId: 'r-2' });

      await screen.findByText(status);
      expect(linksIn('.ev-links')).toEqual([['Voir le récap', '/recap/r-2']]);
    });

    it('ouvrent le lien externe dans un nouvel onglet, et disent où il mène', async () => {
      openEdition({ url: 'https://lan.example/inscription?edition=2' });

      const link = await screen.findByRole('link', {
        name: 'Site externe\u00a0: lan.example (nouvel onglet)',
      });
      expect(link.getAttribute('href')).toBe('https://lan.example/inscription?edition=2');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noreferrer');
    });

    it.each([null, 'javascript:alert(1)', 'data:text/html,bonjour', 'lan.example', '', '/events'])(
      'ne laissent rien sans récap ni adresse web : %s',
      async (url) => {
        openEdition({ ...over, url });

        await screen.findByText('Terminée');
        expect(document.querySelector('.ev-links')).toBeNull();
        expect(document.body.textContent).not.toContain('Site externe');
      },
    );
  });

  it('ne montre que les chiffres clés connus d’une édition terminée', async () => {
    openEdition({ closedAt: '2026-02-10T20:00:00Z' }, { matches: toMatches(aFullMatch(1)) });

    await screen.findByText('Terminée');
    expect(figures()).toEqual([]);
  });

  it('garde les chiffres clés pour la fin : une édition en cours n’en a pas, hors d’une ligue', async () => {
    openEdition(
      { type: 'tournament', hasPublishedResults: true },
      {
        matches: toMatches(aFullMatch(1)),
        topRiser: { profileId: null, nickname: 'Vigie', gain: 3 },
      },
    );

    await screen.findByText('En cours');
    expect(figures()).toEqual([]);
  });

  it('donne gagnant Arrakis quand l’admin a déclaré gagné un événement externe', async () => {
    openEdition({ type: 'external_lan', arrakisWon: true });

    await screen.findByText('Terminée');
    expect(figures()).toEqual([['Vainqueur', 'Arrakis']]);
  });

  it('écrit la date, le lieu et le sous-titre, la diffusion et la description', async () => {
    openEdition({
      date: '2026-02-20',
      location: 'Lyon',
      subtitle: 'Nuit des lanternes',
      streamed: true,
      description: 'Une soirée inventée.',
    });

    expect(
      await screen.findByText('vendredi 20 février 2026 · Lyon · Nuit des lanternes'),
    ).toBeDefined();
    expect(screen.getByText('Diffusé sur Twitch')).toBeDefined();
    expect(screen.getByText('Une soirée inventée.')).toBeDefined();
  });

  it('mène à la page Événements par le fil d’Ariane', async () => {
    openEdition({});

    const trail = within(await screen.findByRole('navigation', { name: 'Fil d’Ariane' }));
    expect(trail.getByRole('link', { name: 'Événements' }).getAttribute('href')).toBe('/events');
  });
});

describe('les couleurs des équipes', () => {
  const crestColors = () =>
    [...document.querySelectorAll<HTMLElement>('.ak-crest')].map((crest) =>
      crest.style.getPropertyValue('--crest-team'),
    );
  const matches = toMatches(aFullMatch(1));
  const teamColors = [
    aPermanentTeam({
      id: 't-1',
      tag: matches[0]?.teamA ?? '',
      name: 'Une équipe',
      color: '#3fb8c9',
    }),
  ];

  it('teintent l’écu dans une ligue ; une équipe sans couleur reste neutre', async () => {
    openEdition({ type: 'league_div1' }, { matches, teamColors });
    await theMatch();

    expect(crestColors()).toEqual(['#3fb8c9', '']);
  });

  it('ne teintent pas les équipes d’un soir, même du même nom', async () => {
    openEdition({ type: 'inhouse' }, { matches, teamColors });
    await theMatch();

    expect(crestColors()).toEqual(['', '']);
  });

  it('laissent le logo d’une équipe permanente à ses matchs de ligue', async () => {
    const site = { logos: { 't-1': '/logo.webp' } };
    openEdition({ type: 'league_div1' }, { matches, teamColors }, '', site);

    await theMatch();
    const logo = await screen.findByAltText(matches[0]?.teamA ?? '');
    expect(logo.getAttribute('src')).toBe('/logo.webp');
    cleanup();

    openEdition({ type: 'inhouse' }, { matches, teamColors }, '', site);
    await theMatch();
    expect(document.querySelector('.ak-crest img')).toBeNull();
  });
});

describe('le classement de ligue', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const [match] = toMatches(aFullMatch(1));
  if (match === undefined) throw new Error('Un match est attendu.');
  const loser = match.winnerTeam === match.teamA ? match.teamB : match.teamA;
  const aTeamOf = (tag: string, overrides: Partial<TeamWithColor> = {}) =>
    aPermanentTeam({
      id: `t-${tag}`,
      tag,
      name: `Équipe ${tag}`,
      divisions: ['div2'],
      ...overrides,
    });
  const teamColors = [
    aTeamOf(match.winnerTeam),
    aTeamOf(loser),
    aTeamOf('NEW'),
    aTeamOf('OLD', { archived: true }),
    aTeamOf('TOP', { divisions: ['div1'] }),
  ];
  const table = async () => {
    fireEvent.click(await screen.findByRole('tab', { name: 'Classement' }));
    const [, ...rows] = within(
      screen.getByRole('table', { name: 'Classement de ligue' }),
    ).getAllByRole('row');
    return rows.map((row) =>
      [...row.querySelectorAll('td')].map(
        (cell) => cell.querySelector('.ev-team-link')?.textContent ?? cell.textContent,
      ),
    );
  };

  it('montre les équipes de la division, même celle qui n’a pas joué', async () => {
    openEdition(
      { type: 'league_div2', hasPublishedResults: true },
      { matches: [match], teamColors },
    );

    expect(await table()).toEqual([
      ['1', `Équipe ${match.winnerTeam}`, '1', '0'],
      ['2', 'Équipe NEW', '0', '0'],
      ['3', `Équipe ${loser}`, '0', '1'],
    ]);
    expect(screen.getByRole('link', { name: 'Équipe NEW' }).getAttribute('href')).toBe(
      '/team/t-NEW',
    );
  });

  it('met tout le monde à zéro sans match publié', async () => {
    openEdition({ type: 'league_div2' }, { teamColors: [aTeamOf('NEW'), aTeamOf('AUT')] });

    expect(await table()).toEqual([
      ['1', 'Équipe AUT', '0', '0'],
      ['1', 'Équipe NEW', '0', '0'],
    ]);
  });

  it('montre la division à zéro si la ligue est clôturée sans match', async () => {
    openEdition(
      { type: 'league_div2', closedAt: '2026-02-14T10:00:00.000Z' },
      { teamColors: [aTeamOf('NEW')] },
    );

    expect(await table()).toEqual([['1', 'Équipe NEW', '0', '0']]);
  });

  it('sans la liste des équipes, montre celles qui ont joué', async () => {
    openEdition({ type: 'league_div2', hasPublishedResults: true }, { matches: [match] });

    expect(await table()).toEqual([
      ['1', match.winnerTeam, '1', '0'],
      ['2', loser, '0', '1'],
    ]);
  });

  it('ne garde que les équipes qui ont joué une fois la ligue terminée', async () => {
    openEdition(
      { type: 'league_div2', hasPublishedResults: true, closedAt: '2026-02-14T10:00:00.000Z' },
      { matches: [match], teamColors },
    );

    expect((await table()).map(([, team]) => team)).toEqual([
      `Équipe ${match.winnerTeam}`,
      `Équipe ${loser}`,
    ]);
  });

  it('réunit une équipe écrite par son tag puis par son nom, dans une même série', async () => {
    const again = {
      ...match,
      matchId: 'm-2',
      matchNumber: 2,
      teamA: `Équipe ${match.winnerTeam}`,
      teamB: loser,
      winnerTeam: `Équipe ${match.winnerTeam}`,
    };
    openEdition(
      { type: 'league_div2', hasPublishedResults: true, closedAt: '2026-02-14T10:00:00.000Z' },
      { matches: [match, again], teamColors },
    );

    expect(await table()).toEqual([
      ['1', `Équipe ${match.winnerTeam}`, '1', '0'],
      ['2', `Équipe ${loser}`, '0', '1'],
    ]);
  });

  it('n’existe pas hors d’une ligue', async () => {
    openEdition({ type: 'tournament' }, { matches: [match], standings: [aStanding()], teamColors });
    fireEvent.click(await screen.findByRole('tab', { name: 'Classement' }));

    expect(screen.queryByRole('table', { name: 'Classement de ligue' })).toBeNull();
  });
});

describe('les matchs à venir d’une ligue (ADR 0062)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T12:00:00Z') });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const LEAGUE = { date: '2026-12-01', hasPublishedResults: true };
  const played = toMatches(aFullMatch(1, { matchday: 3 }));
  const later = aScheduledMatch({
    scheduledMatchId: 'sm-2',
    matchday: 4,
    startsAt: '2027-01-08T19:30:00.000Z',
  });
  const days = async () => {
    await screen.findByRole('tab', { name: 'Journées' });
    return screen.getAllByRole('region').map((day) => day.getAttribute('aria-label'));
  };

  it('suivent les matchs joués, à part, même dans une journée déjà commencée', async () => {
    openEdition(LEAGUE, { matches: played, scheduledMatches: [later, aScheduledMatch()] });

    expect(await days()).toEqual(['Journée 3', 'Journée 3 · à venir', 'Journée 4 · à venir']);
    const day = screen.getByRole('region', { name: 'Journée 3 · à venir' });
    expect([...day.querySelectorAll('.ak-side-name')].map((side) => side.textContent)).toEqual([
      'Les Phares',
      'Marées',
    ]);
    expect(day.querySelector('.ak-score')?.textContent).toBe('VS');
    // 20:00 UTC en hiver : 21 h à Paris.
    expect(day.querySelector('.ak-matchup-note')?.textContent).toBe('J3 · ven. 18 déc., 21:00');
  });

  it('disent la diffusion d’une ligue diffusée, et l’année d’une autre année', async () => {
    openEdition({ ...LEAGUE, streamed: true }, { matches: played, scheduledMatches: [later] });

    await days();
    expect(document.querySelector('.ev-scheduled .ak-matchup-note')?.textContent).toBe(
      'J4 · ven. 8 janv. 2027, 20:30 · Twitch',
    );
  });

  it('mènent chacun à la fiche de match de leur affiche', async () => {
    openEdition(LEAGUE, { matches: played, scheduledMatches: [aScheduledMatch()] });

    await days();
    const link = screen.getByRole('link', {
      name: 'Fiche de match\u00a0: Les Phares contre Marées',
    });
    expect(link.getAttribute('href')).toBe('/event/e-1/sheet/t-1/t-2');
    expect(link.textContent).toBe('Fiche de match');
  });

  it('mènent à la page de chacune de leurs équipes', async () => {
    openEdition(LEAGUE, { scheduledMatches: [aScheduledMatch()] });

    await days();
    const day = within(screen.getByRole('region', { name: 'Journée 3 · à venir' }));
    expect(day.getByRole('link', { name: 'Marées' }).getAttribute('href')).toBe('/team/t-2');
    fireEvent.click(day.getByRole('link', { name: 'Les Phares' }));

    expect(screen.getByTestId('address').textContent).toBe('/team/t-1');
  });

  it('se voient avant le premier résultat', async () => {
    openEdition(
      { ...LEAGUE, hasPublishedResults: false },
      { scheduledMatches: [aScheduledMatch()] },
    );

    expect(await days()).toEqual(['Journée 3 · à venir']);
  });

  it('ne se montrent plus une fois la ligue terminée', async () => {
    openEdition(
      { ...LEAGUE, closedAt: '2026-12-14T10:00:00.000Z' },
      { matches: played, scheduledMatches: [aScheduledMatch()] },
    );

    expect(await days()).not.toContain('Journée 3 · à venir');
    expect(figures().map(([label]) => label)).not.toContain('Prochain match');
  });

  it('donnent, en cours, le leader, la journée en cours et le prochain match', async () => {
    openEdition(LEAGUE, {
      matches: played,
      teamColors: [aPermanentTeam({ divisions: ['div1'] })],
      scheduledMatches: [
        // Son jour est passé, son résultat n'est pas publié : ce n'est plus le prochain.
        aScheduledMatch({ scheduledMatchId: 'sm-0', startsAt: '2026-12-14T20:00:00.000Z' }),
        later,
        aScheduledMatch(),
      ],
    });

    await days();
    expect(figures()).toEqual([
      ['Leader', 'Les Phares1 V · 0 D'],
      ['Journée en cours', '3'],
      ['Prochain match', 'PHA vs MARven. 18 déc., 21:00'],
    ]);
  });

  it('mènent, en tête de la ligue, aux pages du leader et des équipes du prochain match', async () => {
    openEdition(LEAGUE, {
      matches: played,
      teamColors: [aPermanentTeam({ divisions: ['div1'] })],
      scheduledMatches: [aScheduledMatch()],
    });

    await days();
    const links = [...document.querySelectorAll('.ak-key-figures a')];
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Les Phares', '/team/t-1'],
      ['PHA', '/team/t-1'],
      ['MAR', '/team/t-2'],
    ]);
  });

  it('sans match à venir, la journée en cours est la dernière jouée', async () => {
    openEdition(LEAGUE, {
      matches: toMatches([
        ...aFullMatch(1, { matchday: 1, winnerTeam: 'PHA' }),
        ...aFullMatch(2, { matchday: 2, winnerTeam: 'MAR' }),
      ]),
    });

    await days();
    // Une victoire chacune : personne n'est seul en tête.
    expect(figures()).toEqual([['Journée en cours', '2']]);
  });

  describe('annulés ou perdus par forfait (ADR 0064)', () => {
    const cancelled = aScheduledMatch({ ruling: { kind: 'cancelled' } });
    const forfeit = aScheduledMatch({
      scheduledMatchId: 'sm-forfait',
      matchday: 2,
      ruling: { kind: 'forfeit', teamId: 't-1' },
    });
    const note = (name: string) =>
      screen.getByRole('region', { name }).querySelector('.ev-ruled .ak-matchup-note')?.textContent;

    it('se rangent dans leur journée, avec les matchs joués, et le disent', async () => {
      openEdition(
        { ...LEAGUE, streamed: true },
        { matches: played, scheduledMatches: [cancelled, forfeit, later] },
      );

      expect(await days()).toEqual(['Journée 2', 'Journée 3', 'Journée 4 · à venir']);
      expect(note('Journée 3')).toBe('J3 · ven. 18 déc., 21:00 · Annulé');
      expect(note('Journée 2')).toBe(
        'J2 · ven. 18 déc., 21:00 · Forfait de Les Phares · Vainqueur\u00a0: Marées',
      );
      expect(screen.getAllByRole('link', { name: /^Fiche de match/ })).toHaveLength(1);
    });

    it('mettent le vainqueur en avant, sans score', async () => {
      openEdition(LEAGUE, { matches: played, scheduledMatches: [forfeit] });

      await days();
      const day = screen.getByRole('region', { name: 'Journée 2' });
      expect([...day.querySelectorAll('.ak-side.win')].map((side) => side.textContent)).toEqual([
        expect.stringContaining('Marées'),
      ]);
      expect(day.querySelector('.ak-score')?.textContent).toBe('VS');
      expect(within(day).queryByRole('button')).toBeNull();
    });

    it('ne sont plus le prochain match ; un forfait compte pour le leader', async () => {
      openEdition(LEAGUE, { scheduledMatches: [cancelled, forfeit, later] });

      await days();
      expect(figures()).toEqual([
        ['Leader', 'MAR1 V · 0 D'],
        ['Journée en cours', '4'],
        ['Prochain match', 'PHA vs MARven. 8 janv. 2027, 20:30'],
      ]);
    });

    it('restent visibles une fois la ligue terminée, sans la terminer eux-mêmes', async () => {
      openEdition(
        { ...LEAGUE, closedAt: '2026-12-14T10:00:00.000Z' },
        { matches: played, scheduledMatches: [cancelled, later] },
      );

      expect(await days()).toContain('Journée 3');
      expect(note('Journée 3')).toContain('Annulé');
      expect(await days()).not.toContain('Journée 4 · à venir');
    });

    it('existent aussi en anglais', async () => {
      localStorage.setItem('arrakis_lang', 'en');
      openEdition(LEAGUE, { scheduledMatches: [cancelled, forfeit] });

      await screen.findByRole('region', { name: 'Day 3' });
      expect(note('Day 3')).toBe('D3 · Fri 18 Dec, 21:00 · Cancelled');
      expect(note('Day 2')).toBe('D2 · Fri 18 Dec, 21:00 · Les Phares forfeited · Marées wins');
    });
  });

  it('existent aussi en anglais', async () => {
    localStorage.setItem('arrakis_lang', 'en');
    openEdition(LEAGUE, { scheduledMatches: [aScheduledMatch()] });

    const day = await screen.findByRole('region', { name: 'Day 3 · upcoming' });
    expect(day.querySelector('.ak-matchup-note')?.textContent).toBe('D3 · Fri 18 Dec, 21:00');
    expect(screen.getByRole('link', { name: 'Match sheet: Les Phares vs Marées' })).toBeDefined();
  });
});
