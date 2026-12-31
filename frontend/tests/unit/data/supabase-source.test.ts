import { OFFICIAL_SCORING } from '@arrakis/backend/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabaseConfig } from '#src/data/supabase-config.ts';
import { supabaseSource } from '#src/data/supabase-source.ts';
import { teamPast } from '#src/features/team/team.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const EDITION_ID = '20000000-0000-4000-8000-000000000001';

type Row = Readonly<Record<string, unknown>>;

/**
 * Une base qui ne connaît qu'une édition, dont `edition_page_view` rend cette ligne.
 * Une autre vue rend ses lignes de `views`, ou une erreur ; vide par défaut.
 * Rend les vues demandées, chacune avec ses filtres.
 */
function serveEdition(row: Row, views: Readonly<Record<string, readonly Row[] | 'fails'>> = {}) {
  const served = { organizations: [{ id: 'org-1' }], edition_page_view: [row], ...views };
  const asked = new Map<string, URLSearchParams>();
  vi.stubGlobal('fetch', (input: string | URL) => {
    const { pathname, searchParams } = new URL(input);
    const view = pathname.split('/').at(-1) ?? '';
    asked.set(view, searchParams);
    const rows = new Map<string, readonly Row[] | 'fails'>(Object.entries(served)).get(view) ?? [];
    return Promise.resolve(
      rows === 'fails'
        ? Response.json({ code: 'PGRST205', message: 'Vue inconnue' }, { status: 404 })
        : Response.json(rows),
    );
  });
  return asked;
}

describe('lire le motif de bannière d’une édition', () => {
  it('donne le motif choisi par l’admin', async () => {
    serveEdition({ edition_id: EDITION_ID, banner_pattern: 'snow' });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition.bannerPattern).toBe('snow');
  });

  it('n’en donne aucun tant que la base en ligne n’a pas la colonne', async () => {
    serveEdition({ edition_id: EDITION_ID });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition.bannerPattern).toBeNull();
  });
});

describe('lire l’en-tête d’une édition', () => {
  it('donne le sous-titre, la diffusion et la victoire déclarée', async () => {
    serveEdition({
      edition_id: EDITION_ID,
      subtitle: 'Nuit des lanternes',
      streamed: true,
      arrakis_won: true,
    });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition).toMatchObject({
      subtitle: 'Nuit des lanternes',
      streamed: true,
      arrakisWon: true,
    });
  });

  it('s’en passe tant que la base en ligne n’a pas les colonnes', async () => {
    serveEdition({ edition_id: EDITION_ID });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition).toMatchObject({ subtitle: null, streamed: false });
  });
});

describe('lire l’heure de début d’une édition', () => {
  it('garde les heures et les minutes, sur sa page, l’accueil et la liste', async () => {
    const row = { edition_id: EDITION_ID, start_time: '20:30:00' };
    serveEdition(row, { editions_view: [{ ...row, final_games: [] }] });
    const source = supabaseSource();

    expect((await source.loadEdition(EDITION_ID))?.edition.startTime).toBe('20:30');
    expect((await source.loadHome()).editions[0]?.startTime).toBe('20:30');
    expect((await source.loadEditions())[0]?.startTime).toBe('20:30');
  });

  it('n’en donne aucune tant que la base en ligne n’a pas la colonne', async () => {
    const row = { edition_id: EDITION_ID };
    serveEdition(row, { editions_view: [{ ...row, final_games: [] }] });
    const source = supabaseSource();

    expect((await source.loadEdition(EDITION_ID))?.edition.startTime).toBeNull();
    expect((await source.loadHome()).editions[0]?.startTime).toBeNull();
    expect((await source.loadEditions())[0]?.startTime).toBeNull();
  });
});

describe('lire la liste des événements', () => {
  const row = (edition_id: string) => ({ edition_id, final_games: [] });
  const read = async (closed: readonly Row[] | 'fails') => {
    const asked = serveEdition(
      {},
      { editions_view: [row('e-old'), row('e-new')], edition_page_view: closed },
    );
    const editions = await supabaseSource().loadEditions();
    return { asked, seasonClosed: editions.map((e) => [e.editionId, e.seasonClosed]) };
  };

  it('dit quelles éditions sont d’une saison clôturée', async () => {
    const { asked, seasonClosed } = await read([{ edition_id: 'e-old' }]);

    expect(seasonClosed).toEqual([
      ['e-old', true],
      ['e-new', false],
    ]);
    expect(asked.get('edition_page_view')?.get('season_status')).toBe('eq.closed');
    expect(asked.get('edition_page_view')?.get('organization_id')).toBe('eq.org-1');
  });

  it('garde la liste quand les saisons ne se lisent pas', async () => {
    expect((await read('fails')).seasonClosed).toEqual([
      ['e-old', false],
      ['e-new', false],
    ]);
  });
});

describe('lire les récaps d’une édition', () => {
  const aRiser = (publication: string, playerId: string, before: number, after: number) => ({
    publication_id: publication,
    player_id: playerId,
    nickname: playerId,
    rating_before: before,
    rating_after: after,
  });
  const aNewcomer = (publication: string, playerId: string) => ({
    publication_id: publication,
    player_id: playerId,
    nickname: playerId,
    rating: 74,
  });
  const recap_view = [
    { publication_id: 'r-3', emptied: true },
    { publication_id: 'r-2', emptied: false },
    { publication_id: 'r-1', emptied: false },
  ];
  const recapsWith = async (views: Parameters<typeof serveEdition>[1]) => {
    const asked = serveEdition({ edition_id: EDITION_ID, name: 'Ligue D1 #2' }, views);
    const page = await supabaseSource().loadEdition(EDITION_ID);
    expect(page?.edition.name).toBe('Ligue D1 #2');
    return { recaps: page?.recaps, asked };
  };

  it('les donne du plus récent au plus ancien, sans celui dont il ne reste aucun match', async () => {
    const { recaps, asked } = await recapsWith({ recap_view });

    expect(recaps?.map((recap) => recap.publicationId)).toEqual(['r-2', 'r-1']);
    expect(asked.get('recap_view')?.get('order')).toBe('published_at.desc,publication_id.desc');
  });

  it('rend à chacun ses joueurs, dans l’ordre du récap', async () => {
    const { recaps } = await recapsWith({
      recap_view,
      recap_risers_view: [
        aRiser('r-1', 'p-vigie', 80, 83),
        aRiser('r-2', 'p-recif', 60, 65),
        aRiser('r-2', 'p-misaine', 72, 86),
        aRiser('r-2', 'p-ancre', 70, 75),
      ],
      recap_newcomers_view: [aNewcomer('r-1', 'p-mousse')],
    });

    expect(recaps?.map((recap) => recap.risers.map((riser) => riser.playerId))).toEqual([
      // À gain égal, par identifiant.
      ['p-misaine', 'p-ancre', 'p-recif'],
      ['p-vigie'],
    ]);
    expect(recaps?.map((recap) => recap.newcomers.map((player) => player.playerId))).toEqual([
      [],
      ['p-mousse'],
    ]);
  });

  it('se passe des nouveaux tant que la base en ligne n’a pas leur vue', async () => {
    const { recaps } = await recapsWith({ recap_view, recap_newcomers_view: 'fails' });

    expect(recaps?.map((recap) => recap.newcomers)).toEqual([[], []]);
  });

  it.each([
    ['rien n’est publié', { recap_view: [] }],
    ['tous ses matchs ont été retirés', { recap_view: [{ publication_id: 'r-1', emptied: true }] }],
    ['la vue des récaps manque', { recap_view: 'fails' }],
    ['la vue des hausses manque', { recap_view, recap_risers_view: 'fails' }],
  ] as const)('n’en donne aucun, sans bloquer la page, quand %s', async (_case, views) => {
    expect((await recapsWith(views)).recaps).toEqual([]);
  });
});

describe('suivre l’ancienne adresse d’un récap', () => {
  const RECAP_ID = '30000000-0000-4000-8000-000000000001';

  it('donne l’édition de sa publication', async () => {
    const asked = serveEdition({}, { recap_view: [{ edition_id: EDITION_ID }] });

    expect(await supabaseSource().loadRecapEdition(RECAP_ID)).toBe(EDITION_ID);
    expect(asked.get('recap_view')?.get('publication_id')).toBe(`eq.${RECAP_ID}`);
  });

  it.each([RECAP_ID, 'pas-un-uuid'])(
    'n’en donne pas pour une adresse inconnue : %s',
    async (id) => {
      serveEdition({}, { recap_view: [] });

      expect(await supabaseSource().loadRecapEdition(id)).toBeNull();
    },
  );
});

describe('lire les matchs d’une édition', () => {
  /** L'API ne rend jamais plus de 1 000 lignes : 100 parties de dix joueurs. */
  it('continue au-delà des 1 000 premières lignes', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({
      match_id: `m-${String(Math.floor(i / 10))}`,
      match_number: Math.floor(i / 10) + 1,
      line: Math.floor((i % 10) / 2),
      side: i % 2 === 0 ? 'A' : 'B',
      champion: 'Ornn',
    }));
    const asked = serveEdition({ edition_id: EDITION_ID });
    const answer = fetch;
    vi.stubGlobal('fetch', async (input: string) => {
      const url = new URL(input);
      if (!url.pathname.endsWith('/edition_matches_view')) return answer(input);
      await answer(input);
      const from = Number(url.searchParams.get('offset') ?? 0);
      return Response.json(rows.slice(from, from + 1000));
    });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.matches).toHaveLength(101);
    // Sans ordre fixe, une ligne pourrait être sur deux pages, et une autre sur aucune.
    expect(asked.get('edition_matches_view')?.get('order')).toBe('match_id.asc,line.asc,side.asc');
  });
});

describe('lire à quoi mène la page d’une édition', () => {
  const load = async (views: Parameters<typeof serveEdition>[1], row: Row = {}) => {
    const asked = serveEdition(
      { edition_id: EDITION_ID, event_mvp_nickname: 'Misaine', ...row },
      views,
    );
    return { asked, page: await supabaseSource().loadEdition(EDITION_ID) };
  };

  it('donne l’identifiant du MVP', async () => {
    const { page } = await load({ editions: [{ event_mvp_player_id: 'p-1' }] });

    expect(page?.eventMvpId).toBe('p-1');
  });

  it.each([
    ['aucun n’est désigné', { editions: [{ event_mvp_player_id: null }] }],
    ['sa lecture échoue', { editions: 'fails' }],
  ] as const)('n’en donne pas quand %s, et garde son nom', async (_case, editions) => {
    const { page } = await load(editions);

    expect(page?.eventMvpId).toBeNull();
    expect(page?.edition.eventMvp).toBe('Misaine');
  });

  it('donne les joueurs sans fiche : archivés ou fusionnés', async () => {
    const { asked, page } = await load({ players: [{ id: 'p-1' }, { id: 'p-2' }] });

    expect(page?.hiddenPlayerIds).toEqual(new Set(['p-1', 'p-2']));
    expect(asked.get('players')?.get('or')).toBe('(archived.eq.true,merged_into.not.is.null)');
    expect(asked.get('players')?.get('organization_id')).toBe('eq.org-1');
  });

  it('dit qu’il ne les connaît pas quand leur lecture échoue', async () => {
    const { page } = await load({ players: 'fails' });

    expect(page?.hiddenPlayerIds).toBeNull();
  });

  it.each(['https://lan.example/inscription', null])(
    'donne le lien externe tel qu’il est enregistré : %s',
    async (url) => {
      const { page } = await load({}, { url });

      expect(page?.edition.url).toBe(url);
    },
  );
});

describe('lire les couleurs des équipes', () => {
  it('donne chaque équipe, sa couleur, et si elle est archivée', async () => {
    const teams = [
      {
        id: 't-1',
        tag: 'PHA',
        name: 'Phares',
        color: '#3fb8c9',
        divisions: ['div1'],
        archived_at: '2026-12-01',
      },
    ];
    serveEdition({ edition_id: EDITION_ID }, { teams });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.teamColors).toEqual([
      {
        id: 't-1',
        tag: 'PHA',
        name: 'Phares',
        color: '#3fb8c9',
        divisions: ['div1'],
        archived: true,
      },
    ]);
  });

  it('s’en passe tant que la base en ligne n’a pas la colonne', async () => {
    serveEdition({ edition_id: EDITION_ID }, { teams: 'fails' });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.teamColors).toEqual([]);
  });
});

describe('lire les équipes du classement', () => {
  const active = { seasons: [{ id: 's-1', name: 'Saison 3', planned_end_date: null }] };
  const teams = [
    { id: 't-1', tag: 'PHA', name: 'Phares', color: null, divisions: [], archived_at: null },
  ];
  const phares = {
    id: 't-1',
    tag: 'PHA',
    name: 'Phares',
    color: null,
    divisions: [],
    archived: false,
  };

  it('sont lues, pour mener à leur page', async () => {
    serveEdition({}, { ...active, teams });

    expect(await supabaseSource().loadLeaderboard()).toMatchObject({
      seasonName: 'Saison 3',
      teamColors: [phares],
    });
  });

  it('manquent sans vider la page si elles ne se lisent pas', async () => {
    serveEdition({}, { ...active, teams: 'fails' });

    expect(await supabaseSource().loadLeaderboard()).toMatchObject({
      seasonName: 'Saison 3',
      teamColors: [],
    });
  });
});

describe('lire le barème d’une édition', () => {
  const scoringOf = async (row: Row) => {
    serveEdition({ edition_id: EDITION_ID, ...row });
    return (await supabaseSource().loadEdition(EDITION_ID))?.edition.scoring;
  };

  it('donne celui de l’édition', async () => {
    const own = { ...OFFICIAL_SCORING, win: 7 };

    expect(await scoringOf({ scoring: own })).toEqual(own);
  });

  it('donne l’officiel quand l’édition n’en a pas à elle', async () => {
    expect(await scoringOf({ scoring: null })).toEqual(OFFICIAL_SCORING);
  });

  it('donne l’officiel pour un barème mal formé, comme le calcul des points', async () => {
    expect(await scoringOf({ scoring: { win: 1 } })).toEqual(OFFICIAL_SCORING);
  });

  it('n’en donne aucun tant que la base en ligne n’a pas la colonne', async () => {
    expect(await scoringOf({})).toBeNull();
  });
});

describe('lire les cartes des joueurs d’une édition', () => {
  const aCard = (player_id: string, overrides: Row = {}) => ({
    player_id,
    archived: false,
    rating: 80,
    tier: 'gold',
    ...overrides,
  });

  it('les prend dans la saison de l’édition, sans les joueurs archivés', async () => {
    const asked = serveEdition(
      { edition_id: EDITION_ID, season_id: 's-2', match_count: 1 },
      { leaderboard_view: [aCard('p-1'), aCard('p-2', { archived: true })] },
    );

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.cards).toMatchObject([{ playerId: 'p-1', rating: 80, tier: 'gold' }]);
    expect(asked.get('leaderboard_view')?.get('season_id')).toBe('eq.s-2');
  });

  it.each([
    ['hors saison', { season_id: null, match_count: 1 }],
    ['sans match publié', { season_id: 's-2', match_count: 0 }],
  ])('ne demande rien pour une édition %s', async (_case, row) => {
    const asked = serveEdition(
      { edition_id: EDITION_ID, ...row },
      { leaderboard_view: [aCard('p-1')] },
    );

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.cards).toEqual([]);
    expect(asked.has('leaderboard_view')).toBe(false);
  });

  it.each(['external_lan', 'external_event'])(
    'les lit pour les participants d’un événement externe (%s), qui n’a jamais de match',
    async (type) => {
      serveEdition(
        { edition_id: EDITION_ID, type, season_id: 's-2', match_count: 0 },
        { leaderboard_view: [aCard('p-1', { dominant_role: 'MID' })] },
      );

      const page = await supabaseSource().loadEdition(EDITION_ID);

      expect(page?.cards).toMatchObject([{ playerId: 'p-1', rating: 80, role: 'MID' }]);
    },
  );

  it('dit qu’elles manquent, sans bloquer la page, si elles ne se lisent pas', async () => {
    serveEdition(
      { edition_id: EDITION_ID, season_id: 's-2', match_count: 1 },
      { leaderboard_view: 'fails' },
    );

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.cards).toBeNull();
  });
});

describe('lire la liste des événements', () => {
  it('échoue tant que la base en ligne n’a pas la vue : la page le dira', async () => {
    vi.stubGlobal('fetch', (input: string | URL) =>
      Promise.resolve(
        new URL(input).pathname.endsWith('/organizations')
          ? Response.json([{ id: 'org-1' }])
          : Response.json({ code: 'PGRST205', message: 'Vue inconnue' }, { status: 404 }),
      ),
    );

    await expect(supabaseSource().loadEditions()).rejects.toMatchObject({ code: 'PGRST205' });
  });
});

describe('lire l’accueil', () => {
  const edition = {
    edition_id: EDITION_ID,
    name: 'ArrakIn House #6',
    capacity: 40,
    match_count: 0,
  };

  it('donne les éditions, les joueurs de la saison active et sa fin prévue', async () => {
    serveEdition(edition, {
      seasons: [{ id: 's-3', name: 'Saison 3', planned_end_date: '2026-12-31' }],
      leaderboard_view: [{ player_id: 'p-1', nickname: 'Hauban', kda: '3.5' }],
      teams: [{ id: 't-1', tag: 'PHA', name: 'Les Phares', color: '#3fb8c9', archived_at: null }],
    });

    expect(await supabaseSource().loadHome()).toMatchObject({
      seasonName: 'Saison 3',
      teamColors: [{ tag: 'PHA', name: 'Les Phares', color: '#3fb8c9' }],
      editions: [{ name: 'ArrakIn House #6', capacity: 40, hasPublishedResults: false }],
      players: [{ nickname: 'Hauban', kda: 3.5 }],
      plannedEndDate: '2026-12-31',
    });
  });

  it('sans saison active, donne les éditions seules', async () => {
    serveEdition(edition, { leaderboard_view: 'fails' });

    expect(await supabaseSource().loadHome()).toMatchObject({
      editions: [{ name: 'ArrakIn House #6' }],
      players: [],
      plannedEndDate: null,
    });
  });

  it.each(['seasons', 'leaderboard_view'])(
    'garde les éditions quand la lecture de %s échoue, sans top 3 ni fin de saison',
    async (view) => {
      serveEdition(edition, {
        seasons: [{ id: 's-3', name: 'Saison 3', planned_end_date: '2026-12-31' }],
        [view]: 'fails',
      });

      expect(await supabaseSource().loadHome()).toMatchObject({
        editions: [{ name: 'ArrakIn House #6' }],
        players: [],
        plannedEndDate: null,
        seasonUnread: true,
      });
    },
  );

  it.each(['organizations', 'edition_page_view'])(
    'échoue quand la lecture de %s échoue : la page le dira',
    async (view) => {
      serveEdition(edition, { [view]: 'fails' });

      await expect(supabaseSource().loadHome()).rejects.toMatchObject({ code: 'PGRST205' });
    },
  );
});

describe('lire les modules de l’accueil', () => {
  const league = {
    edition_id: EDITION_ID,
    name: 'Ligue D2',
    type: 'league_div2',
    date: '2026-01-05',
    match_count: 1,
    season_status: 'open',
  };
  const rows = (['A', 'B'] as const).map((side) => ({
    match_id: 'm-1',
    match_number: 1,
    is_final: false,
    winner_team: 'PHA',
    line: 0,
    side,
    team: side === 'A' ? 'PHA' : 'MAR',
    role: 'TOP',
    champion: 'Ornn',
  }));

  it('donne la ligue en cours avec ses matchs, et les éditions jouées de la saison', async () => {
    const asked = serveEdition(league, {
      edition_matches_view: rows,
    });

    expect(await supabaseSource().loadHome()).toMatchObject({
      playedEditions: [{ matchCount: 1 }],
      league: {
        edition: { name: 'Ligue D2' },
        matches: [{ teamA: 'PHA', teamB: 'MAR', winnerTeam: 'PHA' }],
      },
    });
    expect(asked.get('edition_matches_view')?.get('edition_id')).toBe(`eq.${EDITION_ID}`);
  });

  it('donne la série d’un match, et s’en passe tant que la base en ligne n’en a pas', async () => {
    const recorded = { series_id: 's-1', round: null, matchday: 4, best_of: 3 };
    serveEdition(league, {
      edition_matches_view: rows.flatMap((row) => [
        { ...row, ...recorded },
        { ...row, match_id: 'm-old', match_number: 99 },
      ]),
    });

    const matches = (await supabaseSource().loadHome()).league?.matches;

    expect(matches?.map(({ series }) => series)).toEqual([
      { id: 's-1', round: null, matchday: 4, bestOf: 3 },
      undefined,
    ]);
  });

  const activeSeason = [{ id: 's-3', name: 'Saison 3', planned_end_date: null }];

  it('compte les titres de MVP sur les éditions, même sans note de saison ni bilan', async () => {
    const asked = serveEdition(league, {
      seasons: activeSeason,
      leaderboard_view: [{ player_id: 'p-1', nickname: 'Lanterne' }],
      // Vigie n'a joué que des In House, que la formule e1_e2 ne note pas.
      editions: ['p-1', 'p-9', 'p-9'].map((id) => ({ event_mvp_player_id: id })),
      season_reviews: [{ player_id: 'p-1', event_mvp_titles: 1 }],
      season_rewards: [{ kind: 'mostEventMvps', player_id: 'p-1', titles: 1 }],
      players: [{ nickname: 'Vigie', archived: false }],
    });

    expect((await supabaseSource().loadHome()).mostEventMvps).toEqual({
      playerId: 'p-9',
      nickname: 'Vigie',
      archived: false,
      titles: 2,
    });
    expect(asked.get('editions')?.get('season_id')).toBe('eq.s-3');
    expect(asked.get('editions')?.get('event_mvp_player_id')).toBe('not.is.null');
    expect(asked.get('players')?.get('id')).toBe('eq.p-9');
  });

  it.each([
    ['les MVP ne se lisent pas', 'fails' as const],
    ['personne n’a de titre de MVP', []],
  ])('garde la saison quand %s', async (_case, editions) => {
    serveEdition(league, {
      seasons: activeSeason,
      leaderboard_view: [{ player_id: 'p-1', nickname: 'Lanterne' }],
      editions,
    });

    expect(await supabaseSource().loadHome()).toMatchObject({
      players: [{ nickname: 'Lanterne' }],
      mostEventMvps: null,
      seasonUnread: false,
    });
  });

  it('ne compte pas une édition sans match, ni celle d’une autre saison', async () => {
    serveEdition(league, {
      edition_page_view: [
        { ...league, match_count: 0 },
        { ...league, season_status: 'closed' },
      ],
    });

    expect((await supabaseSource().loadHome()).playedEditions).toEqual([]);
  });

  it.each(['closed', null])(
    'ne suit pas une ligue hors de la saison active : %s',
    async (status) => {
      serveEdition({ ...league, season_status: status });

      expect(await supabaseSource().loadHome()).toMatchObject({
        league: null,
        leagueUnread: false,
      });
    },
  );

  it('garde l’accueil quand les matchs de la ligue ne se lisent pas', async () => {
    serveEdition(league, { edition_matches_view: 'fails' });

    expect(await supabaseSource().loadHome()).toMatchObject({
      editions: [{ name: 'Ligue D2' }],
      league: null,
      leagueUnread: true,
    });
  });
});

describe('lire le dernier récap pour l’accueil', () => {
  const recap = {
    publication_id: 'r-9',
    published_at: '2026-12-13T21:00:00Z',
    edition_id: EDITION_ID,
    edition_name: 'ArrakIn House #6',
    winner_team: 'Demacia',
    event_mvp_player_id: 'p-1',
    event_mvp_nickname: 'Hauban',
    tier_change_count: 3,
    newcomer_count: 1,
    emptied: false,
  };
  const riser = (player_id: string, rating_after: number) => ({
    publication_id: 'r-9',
    player_id,
    nickname: player_id,
    rating_before: 70,
    rating_after,
    tier: 'silver',
    tier_up: false,
  });
  const finalGame = (match_number: number, winner_team: string) =>
    (['A', 'B'] as const).map((side) => ({
      match_id: `m-${String(match_number)}`,
      match_number,
      is_final: true,
      winner_team,
      line: 0,
      side,
      team: side === 'A' ? 'Demacia' : 'Targon',
      role: 'TOP',
      champion: 'Ornn',
    }));
  const views = {
    recap_view: [recap],
    recap_risers_view: [riser('p-b', 72), riser('p-a', 79)],
    recap_newcomers_view: [
      { publication_id: 'r-9', player_id: 'p-c', nickname: 'Vigie', rating: 74, tier: 'silver' },
    ],
    edition_standings_view: [{ role: 'JGL' }],
    edition_matches_view: [
      ...finalGame(5, 'Demacia'),
      ...finalGame(6, 'Targon'),
      ...finalGame(7, 'Demacia'),
    ],
  };
  const lastRecap = async (overrides: Parameters<typeof serveEdition>[1] = {}) => {
    const asked = serveEdition({ edition_id: EDITION_ID }, { ...views, ...overrides });
    const home = await supabaseSource().loadHome();
    return { recap: home.lastRecap, editions: home.editions, asked };
  };

  it('demande la publication la plus récente dont il reste un match, dans l’organisation', async () => {
    const { asked } = await lastRecap();

    const filters = asked.get('recap_view');
    expect(filters?.get('organization_id')).toBe('eq.org-1');
    expect(filters?.get('emptied')).toBe('eq.false');
    // À égalité de date, l'ordre du domaine (`publicationsInOrder`) : l'identifiant.
    expect(filters?.get('order')).toBe('published_at.desc,publication_id.desc');
    expect(filters?.get('limit')).toBe('1');
  });

  it('donne le vainqueur, le score de la finale, le MVP et son rôle, et qui monte', async () => {
    const { recap: last, asked } = await lastRecap();

    expect(last).toMatchObject({
      publicationId: 'r-9',
      editionName: 'ArrakIn House #6',
      winnerTeam: 'Demacia',
      final: { winner: 'Demacia', loser: 'Targon', wins: 2, losses: 1 },
      eventMvp: { playerId: 'p-1', nickname: 'Hauban' },
      eventMvpRole: 'JGL',
      newcomerCount: 1,
    });
    expect(last?.risers.map((r) => r.playerId)).toEqual(['p-a', 'p-b']);
    expect(asked.get('recap_risers_view')?.get('publication_id')).toBe('in.(r-9)');
    expect(asked.get('edition_standings_view')?.get('player_id')).toBe('eq.p-1');
    expect(asked.get('edition_matches_view')?.get('is_final')).toBe('eq.true');
  });

  it('nomme les nouveaux, avec leur première note et leur palier', async () => {
    const { recap: last, asked } = await lastRecap();

    expect(last?.newcomers).toEqual([
      { playerId: 'p-c', nickname: 'Vigie', rating: 74, tier: 'silver' },
    ]);
    const filters = asked.get('recap_newcomers_view');
    expect(filters?.get('publication_id')).toBe('in.(r-9)');
    // De la meilleure note à la plus basse, comme le domaine.
    expect(filters?.get('order')).toBe('rating.desc,player_id.asc');
  });

  it('tant que la base n’a pas la vue des nouveaux, garde le récap et leur nombre', async () => {
    const { recap: last } = await lastRecap({ recap_newcomers_view: 'fails' });

    expect(last).toMatchObject({ publicationId: 'r-9', newcomers: [], newcomerCount: 1 });
    expect(last?.risers).toHaveLength(2);
  });

  it('sans vainqueur ni MVP, ne cherche ni finale ni rôle', async () => {
    const { recap: last, asked } = await lastRecap({
      recap_view: [
        { ...recap, winner_team: null, event_mvp_player_id: null, event_mvp_nickname: null },
      ],
    });

    expect(last).toMatchObject({
      winnerTeam: null,
      final: null,
      eventMvp: null,
      eventMvpRole: null,
    });
    expect(asked.has('edition_matches_view')).toBe(false);
    expect(asked.has('edition_standings_view')).toBe(false);
  });

  it('se passe du score et du rôle quand ils ne se lisent pas', async () => {
    const { recap: last } = await lastRecap({
      edition_matches_view: 'fails',
      edition_standings_view: 'fails',
    });

    expect(last).toMatchObject({ winnerTeam: 'Demacia', final: null, eventMvpRole: null });
  });

  it.each([
    ['aucune publication', { recap_view: [] }],
    ['la vue des récaps manque', { recap_view: 'fails' }],
    ['la vue des hausses manque', { recap_risers_view: 'fails' }],
  ] as const)('n’en donne pas, et garde l’accueil : %s', async (_case, overrides) => {
    const { recap: last, editions } = await lastRecap(overrides);

    expect(last).toBeNull();
    expect(editions).toHaveLength(1);
  });
});

describe('lire les inscrits d’une édition', () => {
  it('donne leur nom, leur rôle, et la note et l’équipe de leur carte', async () => {
    serveEdition(
      { edition_id: EDITION_ID },
      {
        edition_registrations_view: [
          {
            role: 'TOP',
            player_id: 'p-1',
            nickname: 'Hauban',
            rating: 91,
            tier: 'elite',
            team_tag: 'PHA',
          },
        ],
      },
    );

    expect(await supabaseSource().loadRegistrations(EDITION_ID)).toEqual([
      {
        playerId: 'p-1',
        nickname: 'Hauban',
        role: 'TOP',
        rating: 91,
        tier: 'elite',
        teamTag: 'PHA',
      },
    ]);
  });

  it('rend null tant que la base en ligne n’a pas la vue', async () => {
    serveEdition({ edition_id: EDITION_ID }, { edition_registrations_view: 'fails' });

    expect(await supabaseSource().loadRegistrations(EDITION_ID)).toBeNull();
  });
});

describe('savoir si une édition reçoit des inscriptions', () => {
  it('lit la capacité et la saison close', async () => {
    serveEdition({ edition_id: EDITION_ID, capacity: 40, season_status: 'closed' });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition).toMatchObject({ capacity: 40, seasonClosed: true });
  });

  it('s’en passe tant que la base en ligne n’a pas les colonnes', async () => {
    serveEdition({ edition_id: EDITION_ID });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition).toMatchObject({ capacity: null, seasonClosed: false });
  });
});

describe('lire le champion d’un ancien match, écrit autrement (ADR 0071)', () => {
  const names = ["Kai'sa", 'Garenn'];

  it('donne son nom officiel dans le profil, ou le nom tel quel hors de la liste', async () => {
    serveEdition(
      {},
      {
        player_profile_view: [{ player_id: EDITION_ID, rating: null }],
        player_matches_view: names.map((champion) => ({ champion })),
      },
    );

    expect(await supabaseSource().loadPlayer(EDITION_ID)).toMatchObject({
      matches: [{ champion: "Kai'Sa" }, { champion: 'Garenn' }],
    });
  });

  it('donne son nom officiel dans les matchs d’une édition, ou le nom tel quel hors de la liste', async () => {
    serveEdition(
      { edition_id: EDITION_ID },
      {
        edition_matches_view: names.map((champion, line) => ({
          match_id: 'm-1',
          side: 'A',
          line,
          champion,
        })),
      },
    );

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.matches[0]?.lines.map(({ a }) => a?.champion)).toEqual(["Kai'Sa", 'Garenn']);
  });
});

describe('lire les saisons d’un joueur', () => {
  const PLAYER_ID = '30000000-0000-4000-8000-000000000001';
  const seasons = [
    { id: 's-1', name: 'Saison 1', year: 2025, status: 'closed' },
    { id: 's-3', name: 'Saison 3', year: 2026, status: 'open' },
    { id: 's-2', name: 'Saison 2', year: 2026, status: 'closed' },
  ];
  const aRating = (season_id: string, rating: number) => ({
    season_id,
    dominant_role: 'JGL',
    rating,
    tier: 'silver',
    kda: '3.50',
    breakdown: { games: 3 },
  });
  const aPlayed = (edition_id: string, season_id: string | null, champion: string) => ({
    match_id: `${edition_id}-${champion}`,
    edition_id,
    season_id,
    champion,
    result: 'win',
    kills: 1,
    deaths: 1,
    assists: 1,
  });
  const read = async (views: Parameters<typeof serveEdition>[1]) => {
    const asked = serveEdition(
      {},
      { player_profile_view: [{ player_id: PLAYER_ID, season_id: 's-3' }], seasons, ...views },
    );
    const page = await supabaseSource().loadPlayer(PLAYER_ID);
    if (page === null || 'mergedInto' in page) throw new Error('Le joueur a une page.');
    return { page, asked };
  };

  it('ne donne que celles où il a une note, de la plus récente à la première', async () => {
    const { page, asked } = await read({
      player_season_ratings: [aRating('s-1', 71), aRating('s-3', 80)],
    });

    expect(page.seasons.map(({ name, rating }) => [name, rating.rating])).toEqual([
      ['Saison 3', 80],
      ['Saison 1', 71],
    ]);
    expect(asked.get('player_season_ratings')?.get('player_id')).toBe(`eq.${PLAYER_ID}`);
  });

  it('compte les éditions et les champions d’une saison sur ses matchs, sous leur nom officiel', async () => {
    const { page } = await read({
      player_season_ratings: [aRating('s-1', 71)],
      player_matches_view: [
        aPlayed('e-1', 's-1', "Kai'sa"),
        aPlayed('e-1', 's-1', 'Ahri'),
        aPlayed('e-2', 's-1', "Kai'Sa"),
        aPlayed('e-3', 's-3', 'Zyra'),
      ],
    });

    expect(page.seasons[0]?.rating).toMatchObject({
      kda: 3.5,
      editionsPlayed: 2,
      topChampions: ["Kai'Sa", 'Ahri'],
    });
  });

  it('donne l’or et la durée de chaque match', async () => {
    const { page, asked } = await read({
      player_matches_view: [
        { ...aPlayed('e-1', 's-1', 'Ahri'), gold: 12_400, duration_seconds: 1860 },
      ],
    });

    expect(page.matches[0]).toMatchObject({ gold: 12_400, durationSeconds: 1860 });
    expect(asked.get('player_matches_view')?.get('select')).toMatch(/(^|,)gold(,|$)/);
  });

  it('dit de quelle saison est chaque match, ou qu’il est hors saison', async () => {
    const { page } = await read({
      player_matches_view: [aPlayed('e-1', 's-1', 'Ahri'), aPlayed('e-2', null, 'Ahri')],
    });

    expect(page.profile.seasonId).toBe('s-3');
    expect(page.matches.map((match) => match.seasonId)).toEqual(['s-1', null]);
  });
});

describe('lire les joueurs notés d’une saison, pour la moyenne d’un rôle', () => {
  const views = {
    leaderboard_view: [
      { player_id: 'p-1', dominant_role: 'JGL', archived: true, impact: 80, games: 9, kda: '3' },
    ],
    player_season_ratings: [{ player_id: 'p-1', wins: 6, kills: 40, deaths: 20, assists: 50 }],
  };

  it('ajoute au classement les totaux de chacun', async () => {
    const asked = serveEdition({}, views);

    const [peer] = await supabaseSource().loadSeasonPeers('s-3');

    const totals = { wins: 6, kills: 40, deaths: 20, assists: 50 };
    expect(peer).toMatchObject({
      playerId: 'p-1',
      role: 'JGL',
      archived: true,
      impact: 80,
      games: 9,
      ...totals,
    });
    for (const view of ['leaderboard_view', 'player_season_ratings']) {
      expect(asked.get(view)?.get('season_id')).toBe('eq.s-3');
    }
  });

  it.each(['leaderboard_view', 'player_season_ratings'])('échoue sans %s', async (view) => {
    serveEdition({}, { ...views, [view]: 'fails' });

    await expect(supabaseSource().loadSeasonPeers('s-3')).rejects.toBeDefined();
  });
});

describe('lire l’histoire d’un joueur (ADR 0081)', () => {
  const PLAYER_ID = '30000000-0000-4000-8000-000000000001';
  const seasons = [
    { id: 's-1', name: 'Saison 1', year: 2025, status: 'closed' },
    { id: 's-3', name: 'Saison 3', year: 2026, status: 'open' },
  ];
  const aPlayed = (match_id: string, edition_id: string, overrides: Row = {}) => ({
    match_id,
    edition_id,
    edition_name: `Édition ${edition_id}`,
    edition_type: 'inhouse',
    edition_date: '2026-11-21',
    season_id: 's-3',
    team: 'Zaun',
    champion: 'Vi',
    result: 'win',
    ...overrides,
  });
  const aLine = (match_id: string, edition_id: string, player_id: string, overrides: Row = {}) => ({
    match_id,
    edition_id,
    match_number: 1,
    is_final: true,
    winner_team: 'Zaun',
    side: 'A',
    player_id,
    nickname: player_id === PLAYER_ID ? 'Lanterne' : 'Vigie',
    team: 'Zaun',
    role: 'JGL',
    result: 'win',
    ...overrides,
  });
  const views = {
    player_profile_view: [{ player_id: PLAYER_ID, season_id: 's-3' }],
    seasons,
    player_matches_view: [aPlayed('m-1', 'e-1')],
    edition_matches_view: [aLine('m-1', 'e-1', PLAYER_ID), aLine('m-1', 'e-1', 'p-vigie')],
  };
  const load = async () => {
    const page = await supabaseSource().loadPlayer(PLAYER_ID);
    if (page === null || 'mergedInto' in page) throw new Error('Le joueur a une page.');
    return page;
  };
  const read = async (overrides: Parameters<typeof serveEdition>[1] = {}) => {
    const asked = serveEdition({}, { ...views, ...overrides });
    return { page: await load(), asked };
  };

  it('donne ses titres, même quand la finale s’est jouée sans lui', async () => {
    const { page, asked } = await read({
      edition_matches_view: [
        aLine('m-1', 'e-1', PLAYER_ID, { is_final: false }),
        aLine('m-2', 'e-1', 'p-vigie', { match_number: 2 }),
      ],
    });

    expect(page.story?.titles).toEqual([
      { editionId: 'e-1', name: 'Édition e-1', seasonId: 's-3', teamTag: null },
    ]);
    expect(asked.get('edition_matches_view')?.get('edition_id')).toBe('in.(e-1)');
  });

  it('compte un événement externe gagné, que dit son badge « Champion »', async () => {
    const badge = {
      kind: 'champion',
      count: 1,
      edition_id: 'e-lan',
      edition_name: 'LAN d’été',
      edition_type: 'external_lan',
      edition_date: '2026-07-11',
      closed_at: null,
      season_id: null,
    };
    const { page } = await read({
      player_badges_view: [
        badge,
        { ...badge, kind: 'attendee', edition_id: 'e-perdu' },
        // Un tournoi joué se compte par sa finale, pas une deuxième fois par son badge.
        { ...badge, edition_id: 'e-1', edition_name: 'Édition e-1', edition_type: 'tournament' },
      ],
    });

    expect(page.story?.titles.map(({ name }) => name)).toEqual(['Édition e-1', 'LAN d’été']);
  });

  it('ne donne les dix joueurs que de ses matchs', async () => {
    const { page } = await read({
      edition_matches_view: [...views.edition_matches_view, aLine('m-2', 'e-1', 'p-vigie')],
    });

    expect(page.story?.lineups).toEqual([
      {
        matchId: 'm-1',
        side: 'A',
        playerId: PLAYER_ID,
        nickname: 'Lanterne',
        team: 'Zaun',
        role: 'JGL',
        result: 'win',
      },
      expect.objectContaining({ matchId: 'm-1', nickname: 'Vigie' }),
    ]);
  });

  it('lit la suite quand l’API coupe la réponse à 1000 lignes', async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => aLine('m-1', 'e-1', `p-${String(i)}`));
    serveEdition({}, views);
    const others = globalThis.fetch;
    const orders: (string | null)[] = [];
    vi.stubGlobal('fetch', (input: string | URL) => {
      const { pathname, searchParams } = new URL(input);
      if (!pathname.endsWith('/edition_matches_view')) return others(input);
      orders.push(searchParams.get('order'));
      const from = Number(searchParams.get('offset') ?? 0);
      return Promise.resolve(Response.json(rows.slice(from, from + 1000)));
    });

    expect((await load()).story?.lineups).toHaveLength(1001);
    expect(orders).toEqual(Array(2).fill('match_id.asc,line.asc,side.asc'));
  });

  it('garde la page quand ces matchs ou le classement ne se lisent pas', async () => {
    const { page } = await read({
      edition_matches_view: 'fails',
      leaderboard_view: 'fails',
      player_season_ratings: [{ season_id: 's-3', rating: 80 }],
    });

    expect(page.matches).toHaveLength(1);
    expect(page.story).toBeUndefined();
    expect(page.seasons[0]?.ranking).toBeUndefined();
  });

  it.each([
    ['donne les joueurs sans fiche : archivés ou fusionnés', [{ id: 'p-1' }], new Set(['p-1'])],
    ['garde la page quand leur lecture échoue', 'fails', null],
  ] as const)('%s', async (_case, players, hiddenPlayerIds) => {
    const { page } = await read({ players });

    expect(page.hiddenPlayerIds).toEqual(hiddenPlayerIds);
  });

  it.each([
    ['garde les archivés au rang d’une saison close', 's-1', { rank: 2, rankedCount: 2 }],
    ['les retire du rang de la saison en cours', 's-3', { rank: 1, rankedCount: 1 }],
  ])('%s', async (_case, season_id, position) => {
    const ranked = { games: 5, winrate: 50, kda: '3', tier: 'gold' };
    const { page, asked } = await read({
      player_season_ratings: [{ season_id, rating: 80 }],
      leaderboard_view: [
        { ...ranked, player_id: PLAYER_ID, nickname: 'Lanterne', rating: 80, archived: false },
        { ...ranked, player_id: 'p-vigie', nickname: 'Vigie', rating: 90, archived: true },
      ],
    });

    expect(page.seasons[0]?.ranking?.position).toMatchObject(position);
    expect(page.seasons[0]?.ranking?.tiers.get('p-vigie')).toBe('gold');
    expect(asked.get('leaderboard_view')?.get('season_id')).toBe(`eq.${season_id}`);
  });
});

describe('lire la carte personnalisée d’un joueur (ADR 0055)', () => {
  const profile = { player_id: EDITION_ID, nickname: 'Zéphyr', rating: null };
  const read = async (card: readonly Row[] | 'fails') => {
    serveEdition({}, { player_profile_view: [profile], player_card_view: card });
    return supabaseSource().loadPlayer(EDITION_ID);
  };
  const row = {
    title: 'ace',
    background: 'default',
    main_riot_id: 'Zéphyr#EUW',
    games: 3,
    wins: 2,
    kills: 9,
    deaths: 1,
    assists: 4,
    roles: ['TOP'],
    teams: ['ARK'],
    event_mvps: 1,
    rating: 82,
    impact: 80,
    consistency: 75,
    clutch: 70,
  };

  it('donne ses choix, son compte principal et son parcours', async () => {
    expect(await read([row])).toMatchObject({
      customization: {
        look: { title: 'ace', background: null },
        mainRiotId: 'Zéphyr#EUW',
        career: {
          games: 3,
          roles: ['TOP'],
          teams: ['ARK'],
          eventMvps: 1,
          seasonRating: { rating: 82, impact: 80, consistency: 75, clutch: 70 },
        },
      },
    });
  });

  it('n’a pas de note de saison pour qui n’y a pas joué', async () => {
    expect(await read([{ ...row, rating: null }])).toMatchObject({
      customization: { career: { seasonRating: null } },
    });
  });

  it('manque sans bloquer la page tant que la base en ligne n’a pas la vue', async () => {
    const page = await read('fails');

    expect(page).toMatchObject({ profile: { nickname: 'Zéphyr' } });
    expect(page).not.toHaveProperty('customization');
  });
});

describe('lire la page d’une équipe', () => {
  const teams = [
    { tag: 'PHA', name: 'Phares', color: null, divisions: ['div1'], archived_at: null },
  ];

  /** Un match de la ligue `edition`, joué par une équipe de la page et par une autre. */
  const aMatch = (id: string, edition = 'e-1') => ({
    team_matches_view: { match_id: id, edition_id: edition, season_id: 's-2', won: true },
    edition_matches_view: (['A', 'B'] as const).map((side) => ({
      match_id: id,
      winner_team: 'PHA',
      line: 0,
      side,
      player_id: side === 'A' ? 'p-parti' : 'p-adverse',
      nickname: side,
      team: side === 'A' ? 'PHA' : 'MAR',
      role: 'TOP',
      champion: 'MonkeyKing',
      result: side === 'A' ? 'win' : 'loss',
      duration_seconds: 1800,
    })),
  });
  const LEAGUE_ROW = { edition_id: 'e-1', type: 'league_div1', season_name: 'Saison 2' };
  const aStint = (playerId: string, archived: boolean) => ({
    player_id: playerId,
    status: 'starter',
    players: { nickname: playerId, archived },
  });

  it('donne ses matchs avec leur saison, leur sorte d’édition et leurs joueurs', async () => {
    const own = aMatch('m-1');
    const asked = serveEdition(LEAGUE_ROW, {
      teams,
      team_matches_view: [own.team_matches_view],
      // Un match de la même ligue entre deux autres équipes ne la regarde pas.
      edition_matches_view: [...own.edition_matches_view, ...aMatch('m-2').edition_matches_view],
      players: [{ id: 'p-parti' }],
    });

    const page = await supabaseSource().loadTeam(EDITION_ID);

    expect(page?.matches).toMatchObject([
      {
        matchId: 'm-1',
        editionType: 'league_div1',
        seasonId: 's-2',
        seasonName: 'Saison 2',
        durationSeconds: 1800,
        won: true,
        teamA: 'PHA',
        teamB: 'MAR',
        performances: [
          { playerId: 'p-parti', team: 'PHA', role: 'TOP', champion: 'Wukong', result: 'win' },
          { playerId: 'p-adverse', team: 'MAR', result: 'loss' },
        ],
      },
    ]);
    expect(page?.hiddenPlayerIds).toEqual(new Set(['p-parti']));
    // Dix lignes par match : cette lecture se fait page par page.
    expect(asked.get('edition_matches_view')?.get('limit')).toBe('1000');
  });

  it('donne le palier des joueurs notés, sauf des archivés, qui n’ont plus de carte', async () => {
    serveEdition(
      {},
      {
        teams,
        seasons: [{ id: 's-3', name: 'Saison 3', planned_end_date: null }],
        leaderboard_view: [
          { player_id: 'p-vigie', tier: 'gold', archived: false },
          { player_id: 'p-parti', tier: 'elite', archived: true },
        ],
      },
    );

    const page = await supabaseSource().loadTeam(EDITION_ID);

    expect(page?.tiers).toEqual(new Map([['p-vigie', 'gold']]));
  });

  it('compte parmi ses anciens joueurs un archivé dont le passage dure encore', async () => {
    const own = aMatch('m-1');
    serveEdition(LEAGUE_ROW, {
      teams,
      team_memberships: [aStint('p-parti', true)],
      team_matches_view: [own.team_matches_view],
      edition_matches_view: own.edition_matches_view,
    });

    const page = await supabaseSource().loadTeam(EDITION_ID);

    expect(page && teamPast(page).formerPlayers.map(({ playerId }) => playerId)).toEqual([
      'p-parti',
    ]);
  });

  it.each([
    ['ses joueurs ne se lisent pas', { edition_matches_view: 'fails' as const }],
    ['un match n’a aucun joueur', { edition_matches_view: [] }],
    ['l’édition d’un match manque', { edition_page_view: [] }],
  ])('échoue quand %s : la page ne croit pas son passé vide', async (_case, missing) => {
    const own = aMatch('m-1');
    serveEdition(LEAGUE_ROW, {
      teams,
      team_matches_view: [own.team_matches_view],
      edition_matches_view: own.edition_matches_view,
      ...missing,
    });

    await expect(supabaseSource().loadTeam(EDITION_ID)).rejects.toBeDefined();
  });

  it('donne son roster sans les joueurs archivés', async () => {
    serveEdition(
      {},
      {
        teams,
        seasons: [{ id: 's-3', name: 'Saison 3', planned_end_date: null }],
        team_memberships: [aStint('p-vigie', false), aStint('p-parti', true)],
      },
    );

    const page = await supabaseSource().loadTeam(EDITION_ID);

    expect(page).toMatchObject({ tag: 'PHA', archived: false, seasonName: 'Saison 3' });
    expect(page?.roster).toEqual([
      { playerId: 'p-vigie', nickname: 'p-vigie', status: 'starter', card: null },
    ]);
  });

  it('ne donne rien pour une adresse mal formée', async () => {
    serveEdition({}, { teams });

    expect(await supabaseSource().loadTeam('PHA')).toBeNull();
  });

  it('échoue si ses matchs ne se lisent pas : la page ne les croit pas absents', async () => {
    serveEdition({}, { teams, team_matches_view: 'fails' });

    await expect(supabaseSource().loadTeam(EDITION_ID)).rejects.toMatchObject({ code: 'PGRST205' });
  });
});

describe('lire la fiche de match de deux équipes', () => {
  const PHA = 'a0000000-0000-4000-8000-000000000001';
  const MAR = 'a0000000-0000-4000-8000-000000000002';
  const edition = { edition_id: EDITION_ID, name: 'Ligue D2 #4', type: 'league_div2' };
  const aStint = (teamId: string, playerId: string, archived = false) => ({
    team_id: teamId,
    player_id: playerId,
    players: { nickname: playerId.toUpperCase(), archived },
  });
  const VIEWS = {
    seasons: [{ id: 's-3', name: 'Saison 3', planned_end_date: null }],
    teams: [
      { id: MAR, tag: 'MAR', name: 'Marées', divisions: ['div2'], archived_at: null },
      { id: PHA, tag: 'PHA', name: 'Phares', color: '#3fb8c9', divisions: [], archived_at: null },
    ],
    team_memberships: [
      aStint(PHA, 'vigie'),
      aStint(PHA, 'parti', true),
      aStint(MAR, 'écume'),
      aStint(MAR, 'neuf'),
    ],
    leaderboard_view: [
      { player_id: 'vigie', dominant_role: 'SUP', rating: 71, kda: '3.32', previous_rating: 69 },
      { player_id: 'écume', dominant_role: 'SUP', rating: 62, kda: '2.26', previous_rating: null },
    ],
    player_matches_view: [
      { player_id: 'écume', edition_id: 'e-1', edition_date: '2026-11-01', champion: 'Lulu' },
      { player_id: 'vigie', edition_id: 'e-1', edition_date: '2026-11-01', champion: 'Thresh' },
    ],
    team_matches_view: [
      { team_id: PHA, match_id: 'm-1', edition_id: 'e-1', edition_name: 'Ligue D2 #3', won: true },
      { team_id: MAR, match_id: 'm-1', edition_id: 'e-1', edition_name: 'Ligue D2 #3', won: false },
      { team_id: MAR, match_id: 'm-2', edition_id: 'e-1', edition_name: 'Ligue D2 #3', won: false },
    ],
    editions: [{ event_mvp_player_id: 'vigie' }, { event_mvp_player_id: 'vigie' }],
    editions_view: [{ edition_id: 'e-1', type: 'league_div2' }],
  };
  const read = (
    views: Readonly<Record<string, readonly Row[] | 'fails'>> = {},
    { row = edition, teamA = PHA, teamB = MAR }: { row?: Row; teamA?: string; teamB?: string } = {},
  ) => {
    const asked = serveEdition(row, { ...VIEWS, ...views });
    return { asked, sheet: supabaseSource().loadCommentatorSheet(EDITION_ID, teamA, teamB) };
  };

  it('donne l’édition, et les deux équipes dans l’ordre de l’adresse', async () => {
    const sheet = await read().sheet;

    expect(sheet?.edition).toEqual({ editionId: EDITION_ID, name: 'Ligue D2 #4' });
    expect(sheet?.teams.map(({ team }) => [team.name, team.color])).toEqual([
      ['Phares', '#3fb8c9'],
      ['Marées', null],
    ]);
    expect(sheet).toMatchObject({ cardsUnread: false, matchesUnread: false });
  });

  it('donne les titulaires de chaque équipe avec leur saison, sans les joueurs archivés', async () => {
    const sheet = await read().sheet;

    expect(sheet?.teams[0].starters).toMatchObject([
      {
        playerId: 'vigie',
        nickname: 'VIGIE',
        card: { role: 'SUP', rating: 71, kda: 3.32, previousRating: 69 },
        performances: [{ champion: 'Thresh', editionDate: '2026-11-01' }],
        eventMvps: 2,
      },
    ]);
    expect(sheet?.teams[1].starters).toMatchObject([
      { playerId: 'écume', performances: [{ champion: 'Lulu' }], eventMvps: 0 },
      { playerId: 'neuf', card: null, performances: [], eventMvps: 0 },
    ]);
  });

  it('donne à chaque équipe ses propres matchs', async () => {
    const sheet = await read().sheet;

    expect(sheet?.teams.map(({ matches }) => matches.map((m) => [m.matchId, m.won]))).toEqual([
      [['m-1', true]],
      [
        ['m-1', false],
        ['m-2', false],
      ],
    ]);
  });

  it('donne à chaque match la série et le type de son édition', async () => {
    const [match] = VIEWS.team_matches_view;
    const series = { series_id: 's-1', round: null, best_of: 3, matchday: 2 };

    const sheet = await read({ team_matches_view: [{ ...match, ...series }] }).sheet;

    expect(sheet?.teams[0].matches).toMatchObject([
      { editionType: 'league_div2', series: { id: 's-1', round: null, matchday: 2, bestOf: 3 } },
    ]);
  });

  it('dit que les confrontations manquent si le type des éditions ne se lit pas', async () => {
    const sheet = await read({ editions_view: 'fails' }).sheet;

    expect(sheet).toMatchObject({ matchesUnread: true });
  });

  it('dit que les confrontations manquent si le type d’une seule de leurs éditions manque', async () => {
    const [match] = VIEWS.team_matches_view;
    const unknown = { ...match, match_id: 'm-3', edition_id: 'e-inconnue' };

    const sheet = await read({ team_matches_view: [...VIEWS.team_matches_view, unknown] }).sheet;

    expect(sheet).toMatchObject({ matchesUnread: true });
  });

  it('ne lit que les titulaires actuels, la saison active et la communauté', async () => {
    const { asked, sheet } = read();
    await sheet;

    const filters = (view: string, ...names: string[]) =>
      names.map((name) => asked.get(view)?.get(name));
    expect(filters('team_memberships', 'team_id', 'status', 'left_on')).toEqual([
      `in.(${PHA},${MAR})`,
      'eq.starter',
      'is.null',
    ]);
    expect(filters('leaderboard_view', 'season_id')).toEqual(['eq.s-3']);
    expect(filters('player_matches_view', 'season_id', 'player_id')).toEqual([
      'eq.s-3',
      'in.(vigie,écume,neuf)',
    ]);
    expect(filters('team_matches_view', 'team_id')).toEqual([`in.(${PHA},${MAR})`]);
    // Les titres de la saison active seulement, et jamais d'une édition archivée.
    expect(filters('editions', 'season_id', 'archived_at', 'event_mvp_player_id')).toEqual([
      'eq.s-3',
      'is.null',
      'in.(vigie,écume,neuf)',
    ]);
    for (const view of [
      'edition_page_view',
      'teams',
      'team_memberships',
      'player_matches_view',
      'team_matches_view',
      'editions',
      'editions_view',
    ]) {
      expect([view, ...filters(view, 'organization_id')]).toEqual([view, 'eq.org-1']);
    }
  });

  it('entre deux saisons, donne les titulaires sans note ni partie', async () => {
    const { asked, sheet } = read({ seasons: [] });

    expect((await sheet)?.teams[0].starters).toEqual([
      { playerId: 'vigie', nickname: 'VIGIE', card: null, performances: [], eventMvps: 0 },
    ]);
    expect((await sheet)?.cardsUnread).toBe(false);
    expect(['player_matches_view', 'editions'].filter((view) => asked.has(view))).toEqual([]);
  });

  it.each([
    ['une édition inconnue', { edition_page_view: [] }, {}],
    ['une équipe inconnue', { teams: VIEWS.teams.slice(0, 1) }, {}],
    ['deux fois la même équipe', {}, { teamB: PHA }],
    ['la même équipe en majuscules', {}, { teamB: PHA.toUpperCase() }],
    ['une adresse mal formée', {}, { teamA: 'PHA' }],
    ['une In House, aux équipes d’un soir', {}, { row: { ...edition, type: 'inhouse' } }],
  ])('ne donne rien pour %s', async (_case, views, address) => {
    expect(await read(views, address).sheet).toBeNull();
  });

  describe('la journée de leur match à venir', () => {
    const aScheduled = (matchday: number, teamA = PHA, teamB = MAR) => ({
      scheduled_match_id: `sm-${String(matchday)}`,
      edition_id: EDITION_ID,
      matchday,
      starts_at: '2026-12-18T20:00:00+00:00',
      team_a_id: teamA,
      team_b_id: teamB,
    });

    it('est celle de cette affiche, pas celle du match retour', async () => {
      const { asked, sheet } = read({
        scheduled_matches_view: [aScheduled(6, MAR, PHA), aScheduled(3)],
      });

      expect((await sheet)?.matchday).toBe(3);
      const filters = asked.get('scheduled_matches_view');
      expect(filters?.get('edition_id')).toBe(`eq.${EDITION_ID}`);
      expect(filters?.get('played')).toBe('eq.false');
    });

    it('ne compte pas une affiche annulée ou perdue par forfait', async () => {
      const rows = [{ ...aScheduled(3), cancelled: true }, aScheduled(6)];

      expect((await read({ scheduled_matches_view: rows }).sheet)?.matchday).toBe(6);
    });

    it.each([
      ['sans match à venir', []],
      ['si la même affiche se joue deux fois', [aScheduled(3), aScheduled(6)]],
      ['tant que la base en ligne n’a pas la vue', 'fails' as const],
    ])('manque %s, et la fiche reste entière', async (_case, rows) => {
      const sheet = await read({ scheduled_matches_view: rows }).sheet;

      expect(sheet?.matchday).toBeNull();
      expect(sheet?.teams.map(({ team }) => team.name)).toEqual(['Phares', 'Marées']);
    });
  });

  it('se lit pour une équipe archivée, sans titulaire ni match', async () => {
    const [mar, pha] = VIEWS.teams;
    const sheet = await read({
      teams: [{ ...mar, archived_at: '2026-06-01T10:00:00Z' }, { ...pha }],
      team_memberships: [],
      team_matches_view: [],
    }).sheet;

    expect(sheet?.teams.map(({ team }) => team.archived)).toEqual([false, true]);
    expect(sheet?.teams[1]).toMatchObject({ starters: [], matches: [] });
  });

  it('dit que les notes manquent si elles ne se lisent pas', async () => {
    const sheet = await read({ leaderboard_view: 'fails' }).sheet;

    expect(sheet?.cardsUnread).toBe(true);
    expect(sheet?.teams[0].starters).toMatchObject([{ playerId: 'vigie', card: null }]);
  });

  it('dit que les confrontations manquent tant que la base en ligne n’a pas la vue', async () => {
    const sheet = await read({ team_matches_view: 'fails' }).sheet;

    expect(sheet?.matchesUnread).toBe(true);
    expect(sheet?.teams.map(({ matches }) => matches)).toEqual([[], []]);
  });

  it('se passe des titres de MVP s’ils ne se lisent pas', async () => {
    const sheet = await read({ editions: 'fails' }).sheet;

    expect(sheet?.teams[0].starters).toMatchObject([{ playerId: 'vigie', eventMvps: 0 }]);
  });

  it('échoue si les parties ne se lisent pas : la page ne les croit pas absentes', async () => {
    await expect(read({ player_matches_view: 'fails' }).sheet).rejects.toMatchObject({
      code: 'PGRST205',
    });
  });
});

describe('lire la frise d’un joueur (ADR 0056)', () => {
  const read = async (steps: readonly Row[] | 'fails') => {
    const profile = { player_id: EDITION_ID, nickname: 'Zéphyr', season_id: 's-3', rating: null };
    serveEdition({}, { player_profile_view: [profile], player_timeline_view: steps });
    return supabaseSource().loadPlayer(EDITION_ID);
  };

  it('donne les étapes de toutes ses saisons, chacune avec la sienne', async () => {
    const page = await read([
      { season_id: 's-2', publication_id: 'pub-1', edition_name: 'IH #1', rating: 70 },
      { season_id: 's-3', publication_id: 'pub-2', edition_name: 'IH #2', rating: 81 },
    ]);

    expect(page).toMatchObject({
      timeline: [
        { seasonId: 's-2', publicationId: 'pub-1', editionName: 'IH #1', rating: 70 },
        { seasonId: 's-3', publicationId: 'pub-2', editionName: 'IH #2', rating: 81 },
      ],
    });
  });

  it('manque sans bloquer la page tant que la base en ligne n’a pas la vue', async () => {
    const page = await read('fails');

    expect(page).toMatchObject({ profile: { nickname: 'Zéphyr' } });
    expect(page).not.toHaveProperty('timeline');
  });
});

describe('lire les badges d’un joueur (ADR 0061)', () => {
  const read = async (badges: readonly Row[] | 'fails') => {
    const profile = { player_id: EDITION_ID, nickname: 'Zéphyr', season_id: 's-3', rating: null };
    serveEdition({}, { player_profile_view: [profile], player_badges_view: badges });
    return supabaseSource().loadPlayer(EDITION_ID);
  };

  const flawless = {
    kind: 'flawless',
    count: 2,
    edition_id: 'e-1',
    edition_name: 'IH #1',
    edition_type: 'inhouse',
    edition_date: '2026-11-20',
    closed_at: null,
    has_published_results: true,
    has_published_final: false,
    season_id: 's-3',
  };

  it('donne chaque badge avec l’édition d’où il vient', async () => {
    const page = await read([flawless]);

    expect(page).toMatchObject({
      badges: [
        {
          kind: 'flawless',
          count: 2,
          editionId: 'e-1',
          editionName: 'IH #1',
          editionDate: '2026-11-20',
          seasonId: 's-3',
        },
      ],
    });
  });

  it('les donne sans leur saison tant que la base en ligne n’a pas la colonne', async () => {
    const { season_id: _, ...before } = flawless;

    const page = await read([before]);

    expect(page).toMatchObject({ badges: [{ kind: 'flawless', seasonId: null }] });
  });

  it('écarte ceux d’une édition à venir, selon la règle du domaine (ADR 0027)', async () => {
    const later = { ...flawless, edition_date: '2999-12-31', has_published_results: false };

    const page = await read([
      { ...later, edition_id: 'e-upcoming' },
      { ...later, edition_id: 'e-closed', closed_at: '2026-12-01T20:00:00.000Z' },
      { ...later, edition_id: 'e-played', has_published_results: true },
    ]);

    expect(page).toMatchObject({ badges: [{ editionId: 'e-closed' }, { editionId: 'e-played' }] });
  });

  it('manquent sans bloquer la page tant que la base en ligne n’a pas la vue', async () => {
    const page = await read('fails');

    expect(page).toMatchObject({ profile: { nickname: 'Zéphyr' } });
    expect(page).not.toHaveProperty('badges');
  });
});

describe('lire la page d’une saison', () => {
  const seasons = [
    { id: 's-9', name: 'Saison 9', year: 2025, status: 'closed' },
    { id: 's-10', name: 'Saison 10', year: 2025, status: 'closed' },
    { id: 's-11', name: 'Saison 11', year: 2026, status: 'open', planned_end_date: '2027-01-04' },
  ];
  const read = (views: Parameters<typeof serveEdition>[1] = {}, seasonId: string | null = null) => {
    const asked = serveEdition({}, { seasons, ...views });
    return { asked, page: supabaseSource().loadSeasonPage(seasonId) };
  };

  it('ouvre la saison en cours, puis range les autres de la plus récente à la plus ancienne', async () => {
    const page = await read().page;

    expect(page.season).toEqual({
      seasonId: 's-11',
      name: 'Saison 11',
      closed: false,
      plannedEndDate: '2027-01-04',
      oneRewardEach: false,
    });
    expect(page.seasons.map(({ name }) => name)).toEqual(['Saison 11', 'Saison 10', 'Saison 9']);
  });

  it.each([
    ['les équipes', [{ id: 't-1', tag: 'PHA', name: 'Les Phares' }], [{ tag: 'PHA' }]],
    ['aucune équipe si leur lecture échoue', 'fails' as const, []],
  ])('donne %s, pour les cartes', async (_case, teams, teamColors) => {
    expect(await read({ teams }).page).toMatchObject({ teamColors });
  });

  it('ouvre la saison en cours même si une saison close paraît plus récente', async () => {
    const closed = { id: 's-12', name: 'Saison 12', year: 2027, status: 'closed' };
    const page = await read({ seasons: [closed, ...seasons] }).page;

    expect(page.season?.name).toBe('Saison 11');
  });

  it('range deux saisons de la même année par leur date de début, pas par leur nom', async () => {
    const page = await read({
      seasons: [
        { id: 's-p', name: 'Printemps', year: 2026, status: 'closed', start_date: '2026-03-01' },
        { id: 's-a', name: 'Automne', year: 2026, status: 'closed', start_date: '2026-09-01' },
      ],
    }).page;

    expect(page.seasons.map(({ name }) => name)).toEqual(['Automne', 'Printemps']);
  });

  it('ne lit que les saisons et les récompenses de la communauté', async () => {
    const { asked, page } = read();
    await page;

    expect(asked.get('seasons')?.get('organization_id')).toBe('eq.org-1');
    expect(asked.get('season_rewards')?.get('organization_id')).toBe('eq.org-1');
  });

  it('ouvre la dernière saison close quand aucune n’est en cours', async () => {
    const page = await read({ seasons: seasons.slice(0, 2) }).page;

    expect(page.season).toMatchObject({ seasonId: 's-10', closed: true, plannedEndDate: null });
  });

  it('ne lit que les cartes et les récompenses de la saison demandée', async () => {
    const { asked, page } = read({}, 's-9');

    expect((await page).season?.name).toBe('Saison 9');
    expect(asked.get('leaderboard_view')?.get('season_id')).toBe('eq.s-9');
    expect(asked.get('season_rewards')?.get('season_id')).toBe('eq.s-9');
  });

  it('ne trouve pas une saison inconnue, mais donne la liste', async () => {
    const page = await read({}, 'inconnue').page;

    expect(page.season).toBeNull();
    expect(page.seasons).toHaveLength(3);
  });

  it('range les récompenses dans l’ordre du domaine, avec le pseudo de chaque gagnant', async () => {
    const page = await read({
      season_rewards: [
        { kind: 'bestDuo', player_id: 'p-1', partner_id: 'p-2', games: 6, wins: 5 },
        { kind: 'mostEventMvps', player_id: 'p-3', partner_id: null, titles: 2 },
        { kind: 'mostGames', player_id: 'p-2', partner_id: null },
        { kind: 'breakthrough', player_id: 'p-2', partner_id: null },
        {
          kind: 'mostImproved',
          player_id: 'p-2',
          partner_id: null,
          rating_before: 59,
          rating_after: 73,
        },
        { kind: 'seasonChampion', player_id: 'p-1', partner_id: null },
      ],
      players: [
        { id: 'p-1', nickname: 'Lanterne' },
        { id: 'p-2', nickname: 'Hauban' },
        { id: 'p-3', nickname: 'Vigie', archived: true },
      ],
    }).page;

    expect(page.rewards).toEqual([
      { kind: 'seasonChampion', playerId: 'p-1' },
      { kind: 'mostImproved', playerId: 'p-2', ratingBefore: 59, ratingAfter: 73 },
      { kind: 'breakthrough', playerId: 'p-2' },
      { kind: 'mostGames', playerId: 'p-2' },
      { kind: 'mostEventMvps', playerId: 'p-3', titles: 2 },
      { kind: 'bestDuo', playerIds: ['p-1', 'p-2'], games: 6, wins: 5 },
    ]);
    expect(page.winners.get('p-3')).toEqual({ nickname: 'Vigie', archived: true });
  });

  it('garde ses cartes tant que la base en ligne n’a pas la table des récompenses', async () => {
    const page = await read({
      season_rewards: 'fails',
      leaderboard_view: [{ player_id: 'p-1', nickname: 'Lanterne', kda: '3.5' }],
    }).page;

    expect(page.rewards).toBeNull();
    expect(page.players).toMatchObject([{ nickname: 'Lanterne', kda: 3.5 }]);
  });

  it.each([
    ['en cours', 'open', null, true],
    ['close sous cette règle', 'closed', 'onePerPlayer', true],
    ['close avant elle', 'closed', null, false],
    ['en cours, sur une base qui n’a pas la règle', 'open', undefined, false],
  ])('dit si une personne n’y a qu’une récompense : %s', async (_case, status, rule, expected) => {
    const page = await read({
      seasons: [{ id: 's-1', name: 'Saison 1', year: 2026, status, reward_rules: rule }],
    }).page;

    expect(page.season?.oneRewardEach).toBe(expected);
  });

  describe('ses événements', () => {
    const TODAY = '2026-12-15';
    const event = (name: string, date: string, match_count: number, type = 'inhouse'): Row => ({
      name,
      date,
      match_count,
      type,
    });

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('compte ceux qui ont des matchs, et nomme le prochain qui en aura', async () => {
      const { asked, page } = read({
        edition_page_view: [
          event('Plus tard', '2026-12-28', 0),
          event('LAN ailleurs', '2026-12-16', 0, 'external_lan'),
          event('IH #6', '2026-12-20', 0),
          event('Annulée', '2026-12-01', 0),
          event('IH #5', '2026-11-21', 6),
          event('Ligue', '2026-12-04', 18, 'league_div1'),
        ],
      });

      expect((await page).events).toEqual({ played: 2, games: 24, next: 'IH #6' });
      expect(asked.get('edition_page_view')?.get('season_id')).toBe('eq.s-11');
    });

    it('manquent sans emporter la page', async () => {
      const page = await read({ edition_page_view: 'fails' }).page;

      expect(page.events).toBeNull();
      expect(page.season?.name).toBe('Saison 11');
    });
  });

  describe('la saison d’avant', () => {
    it('vient avec une saison en cours qui n’a pas encore de note', async () => {
      const { asked, page } = read();

      expect((await page).previous?.season.name).toBe('Saison 10');
      expect(asked.get('leaderboard_view')?.get('season_id')).toBe('eq.s-10');
    });

    it.each([
      ['dès qu’elle a une note', { leaderboard_view: [{ player_id: 'p-1' }] }, null],
      ['pour une saison close', {}, 's-10'],
      ['pour la première saison', { seasons: seasons.slice(2) }, null],
    ])('ne vient pas %s', async (_case, views, seasonId) => {
      expect((await read(views, seasonId).page).previous).toBeNull();
    });
  });
});

/** Un badge gagné, tel que la vue le donne. */
const aBadgeRow = (kind: string, season_id: string | null, count = 1, player_id = 'p-1'): Row => ({
  player_id,
  kind,
  count,
  edition_id: `e-${String(season_id)}-${kind}`,
  edition_name: 'IH #1',
  edition_type: 'inhouse',
  edition_date: '2026-01-20',
  closed_at: null,
  has_published_results: true,
  has_published_final: false,
  season_id,
});

describe('lire les champions d’une saison pour ses cartes', () => {
  const played = (playerId: string, champion: string): Row => ({
    player_id: playerId,
    champion,
    result: 'win',
    kills: 1,
    deaths: 1,
    assists: 1,
  });
  const read = (
    rows: readonly Row[] | 'fails',
    ids: readonly string[] = ['p-1', 'p-2'],
    badges: readonly Row[] | 'fails' = 'fails',
  ) => {
    const asked = serveEdition({}, { player_matches_view: rows, player_badges_view: badges });
    return { asked, details: supabaseSource().loadSeasonCardDetails('s-2', ids) };
  };

  it('donne à chaque joueur ses trois plus joués, sur les seuls matchs de cette saison', async () => {
    const { asked, details } = read([
      ...['Zyra', 'Ornn', 'Gnar', 'Ornn', 'Ashe'].map((champion) => played('p-1', champion)),
      played('p-2', 'Lux'),
    ]);

    expect(await details).toEqual(
      new Map([
        ['p-1', { champions: ['Ornn', 'Ashe', 'Gnar'] }],
        ['p-2', { champions: ['Lux'] }],
      ]),
    );
    expect(asked.get('player_matches_view')?.get('season_id')).toBe('eq.s-2');
    expect(asked.get('player_matches_view')?.get('player_id')).toBe('in.(p-1,p-2)');
  });

  it('réunit un champion sous son nom officiel, quelle que soit son écriture', async () => {
    const { details } = read(
      ["Kai'sa", 'Ornn', "Kai'Sa"].map((champion) => played('p-1', champion)),
      ['p-1'],
    );

    expect(await details).toEqual(new Map([['p-1', { champions: ["Kai'Sa", 'Ornn'] }]]));
  });

  it('dit qu’un joueur sans match n’a aucun champion', async () => {
    expect(await read([], ['p-1']).details).toEqual(new Map([['p-1', { champions: [] }]]));
  });

  it('ne lit rien quand la page ne montre aucune carte', async () => {
    const { asked, details } = read([], []);

    expect(await details).toEqual(new Map());
    expect(asked.size).toBe(0);
  });

  it('échoue si les matchs ne se lisent pas : la page s’en passe', async () => {
    await expect(read('fails').details).rejects.toMatchObject({ code: 'PGRST205' });
  });

  /** L'API ne rend jamais plus de 1 000 lignes à la fois ; ici, la 1 001e est à `p-2`. */
  const readLong = (view: 'player_matches_view' | 'player_badges_view', rows: readonly Row[]) => {
    const asked = new Map<string, URLSearchParams>();
    vi.stubGlobal('fetch', (input: string | URL) => {
      const { pathname, searchParams } = new URL(input);
      const name = pathname.split('/').at(-1) ?? '';
      asked.set(name, searchParams);
      const from = Number(searchParams.get('offset') ?? 0);
      return Promise.resolve(Response.json(name === view ? rows.slice(from, from + 1000) : []));
    });
    return { asked, details: supabaseSource().loadSeasonCardDetails('s-2', ['p-1', 'p-2']) };
  };

  it('lit les matchs au-delà des 1 000 premières lignes', async () => {
    const { asked, details } = readLong('player_matches_view', [
      ...Array.from({ length: 1000 }, () => played('p-1', 'Ornn')),
      played('p-2', 'Lux'),
    ]);

    expect((await details).get('p-2')?.champions).toEqual(['Lux']);
    // Sans ordre fixe, une ligne pourrait être sur deux pages, et une autre sur aucune.
    expect(asked.get('player_matches_view')?.get('order')).toBe('match_id.asc,player_id.asc');
  });

  it('lit les badges au-delà des 1 000 premières lignes', async () => {
    const { asked, details } = readLong('player_badges_view', [
      ...Array.from({ length: 1000 }, () => aBadgeRow('lan', 's-2')),
      aBadgeRow('champion', 's-2', 1, 'p-2'),
    ]);

    expect((await details).get('p-2')?.badges).toEqual([{ kind: 'champion', count: 1 }]);
    expect(asked.get('player_badges_view')?.get('order')).toBe(
      'player_id.asc,kind.asc,edition_id.asc',
    );
  });

  it('lit d’un coup les badges de tous ces joueurs, et rend à chacun les siens', async () => {
    const { asked, details } = read(
      [],
      ['p-1', 'p-2'],
      [aBadgeRow('lan', 's-2'), aBadgeRow('champion', 's-2', 1, 'p-2')],
    );

    const found = await details;
    expect(found.get('p-1')?.badges?.map(({ kind }) => kind)).toEqual(['lan']);
    expect(found.get('p-2')?.badges?.map(({ kind }) => kind)).toEqual(['champion']);
    expect(asked.get('player_badges_view')?.get('player_id')).toBe('in.(p-1,p-2)');
  });

  it('donne les badges gagnés dans cette saison, pas ceux d’une autre (ADR 0078)', async () => {
    const { details } = read(
      [],
      ['p-1'],
      [aBadgeRow('champion', 's-3'), aBadgeRow('lan', 's-2'), aBadgeRow('flawless', 's-2', 2)],
    );

    expect((await details).get('p-1')?.badges).toEqual([
      { kind: 'flawless', count: 2 },
      { kind: 'lan', count: 1 },
    ]);
  });
});

describe('lire le bilan de saison d’un joueur (ADR 0063)', () => {
  const read = (rows: readonly Row[] | 'fails') => {
    const asked = serveEdition({}, { season_reviews: rows });
    return { asked, review: supabaseSource().loadSeasonReview('s-3', 'p-1') };
  };
  const aReviewRow: Row = {
    start_rating: 70,
    best_edition: { name: 'ArrakIn House #5' },
    best_edition_gain: 14,
    rank: 7,
    ranked_players: 40,
    event_mvp_titles: 4,
  };

  it('donne sa note de départ, sa meilleure édition, son rang et ses titres', async () => {
    const { asked, review } = read([aReviewRow]);

    expect(await review).toEqual({
      startRating: 70,
      bestEdition: { name: 'ArrakIn House #5', gain: 14 },
      position: { rank: 7, rankedPlayers: 40 },
      eventMvpTitles: 4,
    });
    expect(asked.get('season_reviews')?.get('season_id')).toBe('eq.s-3');
    expect(asked.get('season_reviews')?.get('player_id')).toBe('eq.p-1');
  });

  it('dit ce qui manque : ni départ, ni meilleure édition, ni rang', async () => {
    const row = { best_edition: null, best_edition_gain: null, rank: null, ranked_players: null };

    const { review } = read([{ ...aReviewRow, ...row, start_rating: null, event_mvp_titles: 0 }]);

    expect(await review).toEqual({
      startRating: null,
      bestEdition: null,
      position: null,
      eventMvpTitles: 0,
    });
  });

  it('n’en donne aucun tant que le recalcul n’en a pas écrit', async () => {
    expect(await read([]).review).toBeNull();
  });

  it('échoue tant que la base en ligne n’a pas la table : la page garde le reste', async () => {
    await expect(read('fails').review).rejects.toMatchObject({ code: 'PGRST205' });
  });
});

describe('lire les notes de patch (ADR 0060)', () => {
  const aNoteRow = (row: Row = {}): Row => ({
    patch_note_id: 'n-1',
    formula_number: 1,
    published_at: '2026-10-01T18:00:00+00:00',
    season_id: 's-1',
    title: 'Le large compte double',
    reason: 'Les longues traversées pesaient trop peu.',
    change_before: 'Une fois',
    change_after: 'Deux fois',
    ...row,
  });
  const aShiftRow = (row: Row = {}): Row => ({
    player_id: 'p-1',
    dominant_role: 'TOP',
    rating_before: 82,
    rating_after: 78,
    tier_before: 'gold',
    tier_after: 'silver',
    ...row,
  });
  const PLAYER_ROW = { player_id: 'p-1', nickname: 'Hauban', archived: false, team_tag: 'PHA' };
  /** Une vraie panne, et non une vue que la base n'a pas encore. */
  const breakDown = () => {
    vi.stubGlobal('fetch', (input: string | URL) =>
      Promise.resolve(
        String(input).includes('organizations')
          ? Response.json([{ id: 'org-1' }])
          : Response.json({ code: 'XX000', message: 'Panne' }, { status: 500 }),
      ),
    );
  };

  it('donne chaque note de patch, et l’avant/après avec le pseudo et l’équipe', async () => {
    serveEdition(
      {},
      {
        patch_notes_view: [aNoteRow()],
        patch_note_shifts: [aShiftRow()],
        player_profile_view: [PLAYER_ROW],
      },
    );

    const notes = await supabaseSource().loadPatchNotes();

    expect(notes).toEqual([
      {
        patchNoteId: 'n-1',
        formulaNumber: 1,
        publishedAt: '2026-10-01T18:00:00+00:00',
        title: 'Le large compte double',
        reason: 'Les longues traversées pesaient trop peu.',
        changeBefore: 'Une fois',
        changeAfter: 'Deux fois',
        betweenSeasons: false,
        shifts: [
          {
            playerId: 'p-1',
            nickname: 'Hauban',
            teamTag: 'PHA',
            dominantRole: 'TOP',
            ratingBefore: 82,
            ratingAfter: 78,
            tierBefore: 'gold',
            tierAfter: 'silver',
          },
        ],
      },
    ]);
  });

  it('les demande de la plus récente à la plus ancienne, dans la communauté', async () => {
    const asked = serveEdition({}, { patch_notes_view: [aNoteRow()] });

    await supabaseSource().loadPatchNotes();

    expect(asked.get('patch_notes_view')?.get('order')).toBe('formula_number.desc');
    for (const view of ['patch_notes_view', 'patch_note_shifts', 'player_profile_view']) {
      expect(asked.get(view)?.get('organization_id')).toBe('eq.org-1');
    }
    expect(asked.get('patch_note_shifts')?.get('patch_note_id')).toBe('eq.n-1');
  });

  it('écarte un joueur archivé : il est masqué des pages publiques', async () => {
    serveEdition(
      {},
      {
        patch_notes_view: [aNoteRow()],
        patch_note_shifts: [aShiftRow(), aShiftRow({ player_id: 'p-2' })],
        player_profile_view: [
          PLAYER_ROW,
          { player_id: 'p-2', nickname: 'Épave', archived: true, team_tag: null },
        ],
      },
    );

    const [note] = await supabaseSource().loadPatchNotes();

    expect(note?.shifts.map(({ nickname }) => nickname)).toEqual(['Hauban']);
  });

  it('reconnaît une note de patch publiée entre deux saisons', async () => {
    serveEdition({}, { patch_notes_view: [aNoteRow({ season_id: null })] });

    const [note] = await supabaseSource().loadPatchNotes();

    expect(note).toMatchObject({ betweenSeasons: true, shifts: [] });
  });

  it('n’en donne aucune, et la formule d’origine, tant que la base en ligne n’a pas la vue', async () => {
    serveEdition({}, { patch_notes_view: 'fails' });

    expect(await supabaseSource().loadPatchNotes()).toEqual([]);
    expect(await supabaseSource().loadFormulaNumber()).toBe(0);
  });

  it('échoue sur une vraie panne : la page ne dit pas que la formule est celle d’origine', async () => {
    breakDown();

    await expect(supabaseSource().loadPatchNotes()).rejects.toMatchObject({ code: 'XX000' });
    await expect(supabaseSource().loadFormulaNumber()).rejects.toMatchObject({ code: 'XX000' });
  });

  it('donne le numéro de la dernière formule, 0 sans note de patch', async () => {
    const asked = serveEdition({}, { patch_notes_view: [{ formula_number: 2 }] });
    expect(await supabaseSource().loadFormulaNumber()).toBe(2);
    expect(asked.get('patch_notes_view')?.get('order')).toBe('formula_number.desc');

    serveEdition({}, { patch_notes_view: [] });
    expect(await supabaseSource().loadFormulaNumber()).toBe(0);
  });
});

describe('lire les matchs à venir (ADR 0062)', () => {
  const LEAGUE = {
    edition_id: EDITION_ID,
    name: 'Ligue D1',
    type: 'league_div1',
    date: '2026-01-05',
    match_count: 1,
    season_status: 'open',
  };
  const TEAM = { tag: 'PHA', name: 'Phares', color: null, divisions: ['div1'], archived_at: null };
  const views = {
    teams: [TEAM],
    scheduled_matches_view: [
      {
        scheduled_match_id: 'sm-1',
        edition_id: EDITION_ID,
        matchday: 3,
        starts_at: '2026-12-18T20:00:00+00:00',
        team_a_id: 't-1',
        team_a_tag: 'PHA',
        team_a_name: 'Phares',
        team_b_id: 't-2',
        team_b_tag: 'MAR',
        team_b_name: 'Marées',
        played: false,
      },
    ],
  };
  const expected = [
    {
      scheduledMatchId: 'sm-1',
      editionId: EDITION_ID,
      matchday: 3,
      startsAt: '2026-12-18T20:00:00.000Z',
      teams: [
        { id: 't-1', tag: 'PHA', name: 'Phares' },
        { id: 't-2', tag: 'MAR', name: 'Marées' },
      ],
      // La base en ligne n'a pas encore les colonnes de l'ADR 0064 : il reste à jouer.
      ruling: null,
    },
  ];

  it('d’une édition : ceux qui restent à jouer', async () => {
    const asked = serveEdition(LEAGUE, views);

    expect((await supabaseSource().loadEdition(EDITION_ID))?.scheduledMatches).toEqual(expected);
    const filters = asked.get('scheduled_matches_view');
    expect(filters?.get('played')).toBe('eq.false');
    expect(filters?.get('edition_id')).toBe(`eq.${EDITION_ID}`);
    expect(filters?.get('organization_id')).toBe('eq.org-1');
  });

  it.each([
    ['à jouer', { cancelled: false, forfeit_team_id: null }, null],
    ['annulé', { cancelled: true, forfeit_team_id: null }, { kind: 'cancelled' }],
    [
      'perdu par forfait',
      { cancelled: false, forfeit_team_id: 't-2' },
      { kind: 'forfeit', teamId: 't-2' },
    ],
  ])('%s, tel qu’un admin l’a tranché', async (_case, columns, ruling) => {
    const [row] = views.scheduled_matches_view;
    serveEdition(LEAGUE, { ...views, scheduled_matches_view: [{ ...row, ...columns }] });

    expect((await supabaseSource().loadEdition(EDITION_ID))?.scheduledMatches).toEqual([
      { ...expected[0], ruling },
    ]);
  });

  it('de toute la communauté, pour l’accueil', async () => {
    const asked = serveEdition(LEAGUE, views);

    expect((await supabaseSource().loadHome()).scheduledMatches).toEqual(expected);
    expect(asked.get('scheduled_matches_view')?.has('edition_id')).toBe(false);
  });

  it('de la ligue en cours de la division d’une équipe', async () => {
    serveEdition(LEAGUE, views);

    expect((await supabaseSource().loadTeam(EDITION_ID))?.league).toMatchObject({
      edition: { name: 'Ligue D1' },
      scheduledMatches: expected,
    });
  });

  it.each([
    ['d’une autre division', { ...TEAM, divisions: ['div2'] }],
    ['sans division', { ...TEAM, divisions: [] }],
    ['archivée', { ...TEAM, archived_at: '2026-06-01T10:00:00Z' }],
  ])('une équipe %s n’a pas cette ligue', async (_case, team) => {
    serveEdition(LEAGUE, { ...views, teams: [team] });

    expect((await supabaseSource().loadTeam(EDITION_ID))?.league).toBeNull();
  });

  it('manquent sans bloquer aucune page tant que la base en ligne n’a pas la vue', async () => {
    serveEdition(LEAGUE, { ...views, scheduled_matches_view: 'fails' });
    const source = supabaseSource();

    expect(await source.loadEdition(EDITION_ID)).toMatchObject({
      edition: { name: 'Ligue D1' },
      scheduledMatches: [],
    });
    expect(await source.loadHome()).toMatchObject({
      editions: [{ name: 'Ligue D1' }],
      scheduledMatches: [],
    });
    expect((await source.loadTeam(EDITION_ID))?.league).toMatchObject({
      edition: { name: 'Ligue D1' },
      scheduledMatches: [],
    });
  });

  it('une équipe garde sa page quand sa ligue ne se lit pas', async () => {
    serveEdition(LEAGUE, { ...views, edition_matches_view: 'fails' });

    expect(await supabaseSource().loadTeam(EDITION_ID)).toMatchObject({ tag: 'PHA', league: null });
  });
});

describe('lire les champions, le titre, le fond et les badges de quelques cartes (ADR 0055)', () => {
  const aCardRow = (playerId: string, rating: number | null, row: Row = {}): Row => ({
    player_id: playerId,
    title: 'rookie',
    background: 'void',
    games: 12,
    wins: 6,
    kills: 30,
    deaths: 30,
    assists: 60,
    roles: ['MID'],
    teams: ['PHA'],
    event_mvps: 0,
    rating,
    impact: 70,
    consistency: 70,
    clutch: 70,
    ...row,
  });
  const read = (views: Parameters<typeof serveEdition>[1], ids: readonly string[] = ['p-1']) => {
    const asked = serveEdition({}, { player_badges_view: 'fails', ...views });
    return { asked, details: supabaseSource().loadCardDetails(ids) };
  };

  it('donne à chaque joueur les champions de son profil et ce que sa note permet', async () => {
    const { asked, details } = read(
      {
        player_profile_view: [
          { player_id: 'p-1', top_champions: ['Ornn', 'Gnar'] },
          { player_id: 'p-2', top_champions: ['Ashe'] },
        ],
        player_card_view: [aCardRow('p-1', 95), aCardRow('p-2', 60)],
      },
      ['p-1', 'p-2'],
    );

    expect(await details).toEqual(
      new Map([
        ['p-1', { champions: ['Ornn', 'Gnar'], title: 'rookie', background: 'void' }],
        // Bronze : ses choix sont gardés, cachés.
        ['p-2', { champions: ['Ashe'], title: null, background: null }],
      ]),
    );
    expect(asked.get('player_profile_view')?.get('player_id')).toBe('in.(p-1,p-2)');
    expect(asked.get('player_card_view')?.get('player_id')).toBe('in.(p-1,p-2)');
  });

  it('donne les badges choisis, sinon les plus rares de la saison active (ADR 0078)', async () => {
    const badges = [
      aBadgeRow('champion', 's-2'),
      aBadgeRow('attendee', 's-3', 2),
      aBadgeRow('lan', 's-3'),
    ];
    const badgesOf = async (selected: readonly string[] | undefined) => {
      const { details } = read({
        player_profile_view: [{ player_id: 'p-1', top_champions: [], season_id: 's-3' }],
        player_card_view: [aCardRow('p-1', 60, { selected_badges: selected })],
        player_badges_view: badges,
      });
      return (await details).get('p-1')?.badges?.map(({ kind }) => kind);
    };

    expect(await badgesOf(['attendee', 'champion'])).toEqual(['champion', 'attendee']);
    expect(await badgesOf([])).toEqual(['lan', 'attendee']);
    // La base en ligne n'a pas encore la colonne.
    expect(await badgesOf(undefined)).toEqual(['lan', 'attendee']);
  });

  it('n’en donne aucun tant que la base en ligne ne dit pas leur saison', async () => {
    const { season_id: _, ...before } = aBadgeRow('lan', 's-3');
    const { details } = read({
      player_profile_view: [{ player_id: 'p-1', top_champions: ['Ornn'], season_id: 's-3' }],
      player_card_view: [aCardRow('p-1', 95)],
      player_badges_view: [before],
    });

    expect((await details).get('p-1')).toEqual({
      champions: ['Ornn'],
      title: 'rookie',
      background: 'void',
      badges: [],
    });
  });

  it('garde les champions sans titre ni fond quand les choix ne se lisent pas', async () => {
    const { details } = read({
      player_profile_view: [{ player_id: 'p-1', top_champions: ['Ornn'] }],
      player_card_view: 'fails',
    });

    expect(await details).toEqual(new Map([['p-1', { champions: ['Ornn'] }]]));
  });

  it('garde le titre et le fond quand les champions ne se lisent pas', async () => {
    const { details } = read({
      player_profile_view: 'fails',
      player_card_view: [aCardRow('p-1', 95)],
    });

    expect(await details).toEqual(
      new Map([['p-1', { champions: [], title: 'rookie', background: 'void' }]]),
    );
  });

  it('ne lit rien quand la page n’a aucune carte', async () => {
    const { asked, details } = read({}, []);

    expect(await details).toEqual(new Map());
    expect(asked.size).toBe(0);
  });
});

describe('lire les photos des joueurs', () => {
  it('donne l’adresse publique de chaque image, que son nom au hasard suffit à former', async () => {
    serveEdition({}, { player_photos: [{ player_id: 'p-1', file: 'abc.webp' }] });

    const photos = await supabaseSource(
      supabaseConfig({ url: 'https://base.test/' }),
    ).loadPlayerPhotos();

    expect([...(photos ?? [])]).toEqual([
      ['p-1', 'https://base.test/storage/v1/object/public/player-photos/abc.webp'],
    ]);
  });

  it.each([
    ['n’en donne aucune tant que la base en ligne n’a pas la fonction', 'PGRST202', null],
    ['échoue quand la base refuse, au lieu de la croire en retard', '42501', 'fails'],
  ])('%s', async (_case, code, expected) => {
    vi.stubGlobal('fetch', (input: string | URL) =>
      Promise.resolve(
        new URL(input).pathname.endsWith('/player_photos')
          ? Response.json({ code, message: 'Refus' }, { status: 404 })
          : Response.json([{ id: 'org-1' }]),
      ),
    );

    const photos = await supabaseSource()
      .loadPlayerPhotos()
      .catch(() => 'fails');

    expect(photos).toBe(expected);
  });
});

describe('lire les logos des équipes', () => {
  it('donne l’adresse publique du logo de chaque équipe qui en a un', async () => {
    serveEdition({}, { teams: [{ id: 't-1', logo_file: 't-1/abc.webp' }] });

    const logos = await supabaseSource(
      supabaseConfig({ url: 'https://base.test/' }),
    ).loadTeamLogos();

    expect([...(logos ?? [])]).toEqual([
      ['t-1', 'https://base.test/storage/v1/object/public/team-logos/t-1/abc.webp'],
    ]);
  });

  it.each([
    ['n’en donne aucun tant que la base en ligne n’a pas la colonne', '42703', null],
    ['échoue quand la base refuse, au lieu de la croire en retard', '42501', 'fails'],
  ])('%s', async (_case, code, expected) => {
    vi.stubGlobal('fetch', (input: string | URL) =>
      Promise.resolve(
        new URL(input).pathname.endsWith('/teams')
          ? Response.json({ code, message: 'Refus' }, { status: 400 })
          : Response.json([{ id: 'org-1' }]),
      ),
    );

    const logos = await supabaseSource()
      .loadTeamLogos()
      .catch(() => 'fails');

    expect(logos).toBe(expected);
  });
});

describe('lire l’historique d’un joueur', () => {
  const PLAYER_ID = '30000000-0000-4000-8000-000000000001';
  const played = (match_id: string, overrides: Row = {}) => ({
    match_id,
    edition_id: 'e-1',
    edition_name: 'Ligue des Marées',
    edition_type: 'league_div1',
    edition_date: '2026-12-04',
    season_id: 's-2',
    duration_seconds: 1800,
    team: 'PHA',
    champion: 'MonkeyKing',
    result: 'win',
    kills: 4,
    deaths: 2,
    assists: 6,
    ...overrides,
  });
  /** Les deux joueurs d'une ligne de rôle, un par côté. */
  const lineOf = (match_id: string, match_number: number, overrides: Row = {}) =>
    [
      { side: 'A', team: 'PHA' },
      { side: 'B', team: 'MAR' },
    ].map((side) => ({
      match_id,
      match_number,
      edition_id: 'e-1',
      matchday: 1,
      is_final: false,
      winner_team: 'PHA',
      champion: 'Vi',
      ...side,
      ...overrides,
    }));

  it('range ses parties dans leurs séries, avec tous les matchs de ses éditions', async () => {
    const series = { series_id: 'serie-1', round: 'winnerFinal', best_of: 5 };
    const asked = serveEdition(
      {},
      {
        player_matches_view: [played('m-1')],
        edition_matches_view: [...lineOf('m-1', 1, series), ...lineOf('m-2', 2, series)],
        teams: [{ id: 't-1', tag: 'PHA', name: 'Les Phares', archived_at: null }],
      },
    );

    const history = await supabaseSource().loadPlayerHistory(PLAYER_ID);

    expect(history).toMatchObject([
      {
        editionId: 'e-1',
        editionName: 'Ligue des Marées',
        team: 'Les Phares',
        opponent: 'MAR',
        score: [2, 0],
        result: null,
        round: 'winnerFinal',
        bestOf: 5,
        games: [{ matchId: 'm-1', number: 1, seasonId: 's-2', champion: 'Wukong' }],
      },
    ]);
    expect(asked.get('player_matches_view')?.get('player_id')).toBe(`eq.${PLAYER_ID}`);
    expect(asked.get('player_matches_view')?.get('organization_id')).toBe('eq.org-1');
    expect(asked.get('edition_matches_view')?.get('edition_id')).toBe('in.(e-1)');
    expect(asked.get('edition_matches_view')?.get('organization_id')).toBe('eq.org-1');
  });

  it('se passe des séries tant que la base en ligne n’a pas leurs colonnes', async () => {
    serveEdition(
      {},
      {
        player_matches_view: [played('m-1'), played('m-2')],
        edition_matches_view: [...lineOf('m-1', 1), ...lineOf('m-2', 2)],
      },
    );

    const history = await supabaseSource().loadPlayerHistory(PLAYER_ID);

    expect(history).toMatchObject([{ score: [2, 0], result: 'win', bestOf: 3 }]);
  });

  it('lit la suite quand l’API coupe la réponse à 1000 lignes', async () => {
    const rows = Array.from({ length: 501 }, (_, i) =>
      lineOf(`m-${String(i)}`, i, { matchday: i }),
    ).flat();
    vi.stubGlobal('fetch', (input: string | URL) => {
      const { pathname, searchParams } = new URL(input);
      const from = Number(searchParams.get('offset') ?? 0);
      const answers: Readonly<Record<string, readonly Row[]>> = {
        organizations: [{ id: 'org-1' }],
        player_matches_view: [played('m-0'), played('m-500')],
        edition_matches_view: rows.slice(from, from + 1000),
      };
      return Promise.resolve(Response.json(answers[pathname.split('/').at(-1) ?? ''] ?? []));
    });

    const history = await supabaseSource().loadPlayerHistory(PLAYER_ID);

    expect(history.map((series) => series.id)).toEqual(['m-500', 'm-0']);
  });

  it('est vide, sans rien demander d’autre, pour qui n’a pas joué', async () => {
    const asked = serveEdition({});

    expect(await supabaseSource().loadPlayerHistory(PLAYER_ID)).toEqual([]);
    expect(asked.has('edition_matches_view')).toBe(false);
  });
});

describe('lire les dix joueurs d’une partie de l’historique', () => {
  const GAME = { matchId: 'm-1', seasonId: 's-2' };
  const player = {
    match_id: 'm-1',
    match_number: 1,
    winner_team: 'PHA',
    line: 0,
    side: 'A',
    player_id: 'p-1',
    nickname: 'Lanterne',
    team: 'PHA',
    role: 'TOP',
    champion: 'Vi',
  };

  it('donne les deux équipes et le palier de chacun dans la saison de l’édition', async () => {
    const asked = serveEdition(
      {},
      {
        edition_matches_view: [player, { ...player, side: 'B', team: 'MAR', player_id: 'p-2' }],
        leaderboard_view: [{ player_id: 'p-1', tier: 'gold' }],
      },
    );

    const opened = await supabaseSource().loadHistoryGame(GAME);

    expect(opened?.players).toMatchObject({ teamA: 'PHA', teamB: 'MAR', winnerTeam: 'PHA' });
    expect(opened?.players.lines).toMatchObject([
      { role: 'TOP', a: { playerId: 'p-1' }, b: { playerId: 'p-2' } },
    ]);
    expect(opened?.tiers).toEqual(new Map([['p-1', 'gold']]));
    expect(asked.get('edition_matches_view')?.get('match_id')).toBe('eq.m-1');
    expect(asked.get('leaderboard_view')?.get('season_id')).toBe('eq.s-2');
  });

  it('ne donne pas le palier d’un joueur archivé : il n’a plus de carte publique', async () => {
    serveEdition(
      {},
      {
        edition_matches_view: [player],
        leaderboard_view: [{ player_id: 'p-1', tier: 'gold', archived: true }],
      },
    );

    const opened = await supabaseSource().loadHistoryGame(GAME);

    expect(opened?.players.lines[0]?.a?.playerId).toBe('p-1');
    expect(opened?.tiers.size).toBe(0);
  });

  it('se passe des paliers s’ils ne se lisent pas', async () => {
    serveEdition({}, { edition_matches_view: [player], leaderboard_view: 'fails' });

    const opened = await supabaseSource().loadHistoryGame(GAME);

    expect(opened?.players.teamA).toBe('PHA');
    expect(opened?.tiers.size).toBe(0);
  });

  it('ne demande aucun palier hors saison', async () => {
    const asked = serveEdition({}, { edition_matches_view: [player] });

    const offSeason = await supabaseSource().loadHistoryGame({ ...GAME, seasonId: null });

    expect(offSeason?.tiers.size).toBe(0);
    expect(asked.has('leaderboard_view')).toBe(false);
  });

  it('n’en donne aucun pour un match supprimé depuis', async () => {
    serveEdition({});

    expect(await supabaseSource().loadHistoryGame(GAME)).toBeNull();
  });
});

/** Un joueur noté, tel que `gallery_view` le donne. */
const aRatedRow = (player_id: string, rating: number, overrides: Row = {}): Row => ({
  player_id,
  nickname: player_id,
  aliases: [],
  dominant_role: 'MID',
  rating,
  tier: 'silver',
  archived: false,
  ...overrides,
});
/** Deux saisons : la 3 en cours, la 2 close ; et les joueurs notés de chacune. */
const serveSeasons = (bySeason: Readonly<Record<string, readonly Row[]>>, others = {}) => {
  const views: Readonly<Record<string, readonly Row[]>> = {
    organizations: [{ id: 'org-1' }],
    seasons: [
      { id: 's-2', name: 'Saison 2', year: 2026, status: 'closed', start_date: '2026-01-05' },
      { id: 's-3', name: 'Saison 3', year: 2026, status: 'open', start_date: '2026-09-01' },
    ],
    ...others,
  };
  vi.stubGlobal('fetch', (input: string | URL) => {
    const { pathname, searchParams } = new URL(input);
    const view = pathname.split('/').at(-1) ?? '';
    const season = searchParams.get('season_id')?.replace('eq.', '') ?? '';
    const rows = (view === 'gallery_view' ? bySeason[season] : views[view]) ?? [];
    const shown =
      searchParams.get('archived') === 'eq.false' ? rows.filter((r) => !r.archived) : rows;
    return Promise.resolve(Response.json(shown));
  });
};

describe('lire ce que trouve la recherche rapide', () => {
  it('donne à chaque joueur la note de la dernière saison où il a joué', async () => {
    serveSeasons({
      's-3': [aRatedRow('p-present', 80)],
      's-2': [aRatedRow('p-present', 71), aRatedRow('p-absent', 86)],
    });

    const { players } = await supabaseSource().loadQuickSearch();

    expect(players.map((p) => [p.playerId, p.seasonName, p.rating])).toEqual([
      ['p-present', 'Saison 3', 80],
      ['p-absent', 'Saison 2', 86],
    ]);
  });

  it('laisse de côté un joueur archivé, qui n’a plus de carte publique', async () => {
    serveSeasons({
      's-3': [aRatedRow('p-parti', 80, { archived: true }), aRatedRow('p-present', 75)],
    });

    const { players } = await supabaseSource().loadQuickSearch();

    expect(players.map((p) => p.playerId)).toEqual(['p-present']);
  });

  it('donne les équipes permanentes, avec les tags et les noms qu’elles ont portés', async () => {
    const teams = [
      {
        id: 't-1',
        tag: 'PHA',
        name: 'Les Phares',
        color: '#3fb8c9',
        former_tags: ['FEU'],
        former_names: ['Les Feux'],
      },
    ];
    serveSeasons({}, { teams });

    expect((await supabaseSource().loadQuickSearch()).teams).toEqual([
      {
        teamId: 't-1',
        tag: 'PHA',
        name: 'Les Phares',
        color: '#3fb8c9',
        formerNames: ['FEU', 'Les Feux'],
      },
    ]);
  });

  it('donne les éditions, avec leur date', async () => {
    serveSeasons(
      {},
      { editions_view: [{ edition_id: 'e-1', name: 'Ligue D1 #2', date: '2026-10-03' }] },
    );

    expect((await supabaseSource().loadQuickSearch()).editions).toEqual([
      { editionId: 'e-1', name: 'Ligue D1 #2', date: '2026-10-03' },
    ]);
  });
});

describe('lire la page Joueurs', () => {
  it('range chaque joueur sous sa dernière saison, avec sa note d’alors', async () => {
    serveSeasons({
      's-3': [aRatedRow('p-present', 80)],
      's-2': [aRatedRow('p-present', 71), aRatedRow('p-absent', 86)],
    });

    const { seasons } = await supabaseSource().loadGallery();

    expect(
      seasons.map(({ name, closed, players }) => [
        name,
        closed,
        players.map((p) => [p.playerId, p.rating]),
      ]),
    ).toEqual([
      ['Saison 3', false, [['p-present', 80]]],
      ['Saison 2', true, [['p-absent', 86]]],
    ]);
  });

  it('laisse de côté un joueur archivé', async () => {
    serveSeasons({ 's-3': [aRatedRow('p-parti', 80, { archived: true }), aRatedRow('p-1', 75)] });

    const { seasons } = await supabaseSource().loadGallery();

    expect(seasons.flatMap(({ players }) => players.map((p) => p.playerId))).toEqual(['p-1']);
  });

  it('garde ses cartes si les équipes ne se lisent pas', async () => {
    serveEdition(
      {},
      {
        seasons: [{ id: 's-3', name: 'Saison 3', year: 2026, status: 'open' }],
        gallery_view: [aRatedRow('p-1', 75)],
        teams: 'fails',
      },
    );

    expect(await supabaseSource().loadGallery()).toMatchObject({
      seasons: [{ seasonId: 's-3', players: [{ playerId: 'p-1' }] }],
      teamColors: [],
    });
  });
});
