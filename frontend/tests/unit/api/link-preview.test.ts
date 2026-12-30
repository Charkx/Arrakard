import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '#api/link-preview.ts';
import { supabaseConfig } from '#src/data/supabase-config.ts';
import { DICTIONARY } from '#src/shared/i18n/dictionary.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const PUBLICATION_ID = '30000000-0000-4000-8000-000000000001';
const EDITION_ID = '20000000-0000-4000-8000-000000000001';

const aRecap = (row: Readonly<Record<string, unknown>> = {}) => ({
  publication_id: PUBLICATION_ID,
  edition_id: EDITION_ID,
  emptied: false,
  ...row,
});

/** Une ligne de la vue `editions_view`, telle que l'aperçu la lit. */
const anEdition = (row: Readonly<Record<string, unknown>> = {}) => ({
  edition_id: EDITION_ID,
  name: 'LAN d’été',
  date: '2026-08-01',
  type: 'tournament',
  arrakis_won: null,
  final_games: [
    { match_number: 4, winner_team: 'Spirale' },
    { match_number: 5, winner_team: 'Vortex' },
  ],
  ...row,
});

const PLAYER_ID = '40000000-0000-4000-8000-000000000001';
/** Un ancien profil, fusionné : il n'est plus dans la vue. */
const MERGED_ID = '40000000-0000-4000-8000-000000000002';

/** Une ligne de la vue `player_profile_view`, telle que l'aperçu la lit. */
const aPlayer = (row: Readonly<Record<string, unknown>> = {}) => ({
  player_id: PLAYER_ID,
  nickname: 'Lanterne',
  archived: false,
  season_name: 'Saison 3',
  rating: 83,
  tier: 'gold',
  ...row,
});

const ORGANIZATION_ID = '10000000-0000-4000-8000-000000000001';

type Rows = readonly Readonly<Record<string, unknown>>[];

/** Une édition et ses récaps. */
const serve = (edition: Readonly<Record<string, unknown>>, ...recaps: Rows) =>
  serveViews({ editions_view: [anEdition(edition)], recap_view: recaps });
const servePlayer = (row?: Readonly<Record<string, unknown>>) =>
  serveViews({ player_profile_view: [aPlayer(row)] });

/**
 * Une base où l'organisation `arrakis` a ces lignes. Elle applique les filtres
 * demandés (`colonne=eq.valeur`). Rend les appels reçus.
 */
function serveViews(views: Readonly<Record<string, Rows>>) {
  const tables = new Map<string, Rows>([
    ['organizations', [{ id: ORGANIZATION_ID, slug: 'arrakis' }]],
    ...Object.entries(views).map(([view, rows]): [string, Rows] => [
      view,
      rows.map((row) => ({ organization_id: ORGANIZATION_ID, ...row })),
    ]),
  ]);
  const calls: { url: URL; headers: Headers }[] = [];
  vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, headers: new Headers(init?.headers) });
    const filters = [...url.searchParams].filter(([, value]) => value.startsWith('eq.'));
    const rows = tables.get(url.pathname.split('/').at(-1) ?? '') ?? [];
    return Promise.resolve(
      Response.json(
        rows.filter((row) =>
          filters.every(([column, value]) => `eq.${String(row[column])}` === value),
        ),
      ),
    );
  });
  return calls;
}

/** Ce que Vercel donne à la fonction : l'adresse réécrite, en `http` même sur un site en `https`. */
const askFor = (page: string, id: string, query: Readonly<Record<string, string>> = {}) =>
  GET(
    new Request(
      `http://arrakard.example/api/link-preview?${new URLSearchParams({ ...query, page, id }).toString()}`,
    ),
  );
const ask = (id = PUBLICATION_ID) => askFor('recap', id);
const askEvent = (query?: Readonly<Record<string, string>>) => askFor('event', EDITION_ID, query);
const askPlayer = (id = PLAYER_ID) => askFor('player', id);

/** Les balises d'aperçu, telles qu'un robot les lit : `property` pour Open Graph, `name` pour Twitter. */
async function tagsOf(response: Response): Promise<Record<string, string | null>> {
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  return Object.fromEntries(
    [...page.querySelectorAll('meta[property^="og:"], meta[name]')].map((meta) => [
      meta.getAttribute('property') ?? meta.getAttribute('name') ?? '',
      meta.getAttribute('content'),
    ]),
  );
}

describe('l’aperçu de lien d’un récap', () => {
  it('montre le nom de l’édition, le vainqueur et l’image', async () => {
    serve({}, aRecap());

    const response = await ask();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await tagsOf(response)).toEqual({
      'og:type': 'website',
      'og:site_name': 'Arrakard',
      'og:url': `https://arrakard.example/event/${EDITION_ID}?recap=${PUBLICATION_ID}`,
      'og:title': 'LAN d’été',
      'og:description': 'Vainqueur\u00a0: Vortex',
      'og:image': 'https://arrakard.example/recap-link-preview.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'Arrakard, récap',
      'twitter:card': 'summary_large_image',
    });
  });

  it('vidé de ses matchs, montre l’événement', async () => {
    serve({ final_games: [] }, aRecap({ emptied: true }));

    expect(await tagsOf(await ask())).toMatchObject({
      'og:url': `https://arrakard.example/event/${EDITION_ID}`,
      'og:title': 'LAN d’été',
      'og:description': '1 août 2026',
    });
  });

  it.each([
    ['un récap', ask],
    ['une fiche', askPlayer],
  ])('donne pour %s une image que le site sert, à la taille annoncée', async (_name, preview) => {
    serveViews({
      editions_view: [anEdition()],
      recap_view: [aRecap()],
      player_profile_view: [aPlayer()],
    });

    const tags = await tagsOf(await preview());

    const png = readFileSync(`public${new URL(tags['og:image'] ?? '').pathname}`);
    // Un PNG écrit sa largeur puis sa hauteur à partir du 17e octet.
    expect(String(png.readUInt32BE(16))).toBe(tags['og:image:width']);
    expect(String(png.readUInt32BE(20))).toBe(tags['og:image:height']);
  });

  it('dit seulement « Récap » sans vainqueur', async () => {
    serve({ final_games: [] }, aRecap());

    const tags = await tagsOf(await ask());

    expect(tags['og:description']).toBe('Récap');
  });

  it('écrit tels quels les guillemets, « < » et « & » d’un nom, sans casser la page', async () => {
    const editionName = `"><script>alert('1')</script> & Cie &quot;`;
    const winnerTeam = `L'équipe "A" <b>&amp;`;
    serve(
      { name: editionName, final_games: [{ match_number: 1, winner_team: winnerTeam }] },
      aRecap(),
    );

    const response = await ask();
    const html = await response.clone().text();
    const tags = await tagsOf(response);

    expect(html).not.toContain('<script');
    expect(tags['og:title']).toBe(editionName);
    expect(tags['og:description']).toBe(`Vainqueur\u00a0: ${winnerTeam}`);
  });

  it('suit une correction : rien n’est gardé d’une lecture à l’autre', async () => {
    serve({}, aRecap());
    const before = await ask();
    serve({ final_games: [{ match_number: 1, winner_team: 'Spirale' }] }, aRecap());

    const after = await ask();

    expect((await tagsOf(before))['og:description']).toContain('Vortex');
    expect((await tagsOf(after))['og:description']).toContain('Spirale');
    expect(after.headers.get('cache-control')).toBe('no-store');
  });

  it('lit la même base que le site, avec sa clé publique', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://base.example/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_essai');
    const calls = serve({}, aRecap());

    await ask();

    expect(calls.map(({ url }) => url.origin + url.pathname)).toEqual([
      'https://base.example/rest/v1/organizations',
      'https://base.example/rest/v1/recap_view',
      'https://base.example/rest/v1/editions_view',
      'https://base.example/rest/v1/recap_view',
    ]);
    for (const { headers } of calls) {
      expect(headers.get('apikey')).toBe('sb_publishable_essai');
      expect(headers.get('authorization')).toBe('Bearer sb_publishable_essai');
    }
  });

  it('sans variables, vise la même base locale que le site', async () => {
    for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_ORGANIZATION_SLUG']) {
      vi.stubEnv(name, undefined);
    }
    const { api, key, organizationSlug } = supabaseConfig();
    const calls = serve({}, aRecap());

    await ask();

    expect(calls[0]?.url.href.startsWith(`${api}/rest/v1/`)).toBe(true);
    expect(calls[0]?.url.searchParams.get('slug')).toBe(`eq.${organizationSlug}`);
    expect(calls[0]?.headers.get('apikey')).toBe(key);
  });
});

describe('l’aperçu de lien d’un événement', () => {
  it('montre son nom, le vainqueur de la dernière manche de sa finale et l’image du récap', async () => {
    serve({}, aRecap());

    const response = await askEvent();

    expect(response.status).toBe(200);
    expect(await tagsOf(response)).toMatchObject({
      'og:url': `https://arrakard.example/event/${EDITION_ID}`,
      'og:title': 'LAN d’été',
      'og:description': 'Vainqueur\u00a0: Vortex',
      'og:image': 'https://arrakard.example/recap-link-preview.png',
    });
  });

  it.each([
    ['joué', {}, 'Vortex'],
    ['externe, déclaré gagné', { type: 'external_lan', arrakis_won: true, final_games: [] }, null],
  ])('donne le vainqueur d’un événement %s, même sans récap', async (_case, edition, winner) => {
    serve(edition);

    expect(await tagsOf(await askEvent())).toMatchObject({
      'og:description': `Vainqueur\u00a0: ${winner ?? DICTIONARY.fr['community.name']}`,
      'og:image': 'https://arrakard.example/link-preview.png',
    });
  });

  it('dit seulement « Récap » sans vainqueur', async () => {
    serve({ final_games: [] }, aRecap());

    expect((await tagsOf(await askEvent()))['og:description']).toBe('Récap');
  });

  it.each([
    ['à venir', {}, []],
    ['externe sans victoire', { type: 'external_event', arrakis_won: false }, []],
    ['dont les matchs ont été retirés', {}, [aRecap({ emptied: true })]],
  ])('donne la date d’un événement %s', async (_case, edition, recaps) => {
    serve({ final_games: [], ...edition }, ...recaps);

    expect(await tagsOf(await askEvent())).toMatchObject({
      'og:description': '1 août 2026',
      'og:image': 'https://arrakard.example/link-preview.png',
    });
  });

  it('garde dans son adresse le récap que le lien désigne', async () => {
    serve({}, aRecap());

    expect((await tagsOf(await askEvent({ recap: PUBLICATION_ID })))['og:url']).toBe(
      `https://arrakard.example/event/${EDITION_ID}?recap=${PUBLICATION_ID}`,
    );
  });

  it.each([
    ['inconnu', '30000000-0000-4000-8000-000000000009', aRecap()],
    ['vidé de ses matchs', PUBLICATION_ID, aRecap({ emptied: true })],
  ])('oublie dans son adresse un récap %s', async (_case, recap, served) => {
    serve({}, served);

    expect((await tagsOf(await askEvent({ recap })))['og:url']).toBe(
      `https://arrakard.example/event/${EDITION_ID}`,
    );
  });
});

describe('l’aperçu de lien d’une fiche de joueur', () => {
  it('montre le pseudo, la note, le palier et l’image', async () => {
    servePlayer();

    const response = await askPlayer();

    expect(response.status).toBe(200);
    expect(await tagsOf(response)).toEqual({
      'og:type': 'website',
      'og:site_name': 'Arrakard',
      'og:url': `https://arrakard.example/player/${PLAYER_ID}`,
      'og:title': 'Lanterne',
      'og:description': 'Note 83 · Or',
      'og:image': 'https://arrakard.example/link-preview.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'Arrakard',
      'twitter:card': 'summary_large_image',
    });
  });

  it('d’un joueur sans note de saison, le dit sans inventer de note', async () => {
    servePlayer({ rating: null, tier: null });

    const tags = await tagsOf(await askPlayer());

    expect(tags['og:title']).toBe('Lanterne');
    expect(tags['og:description']).toBe('Pas encore de partie cette saison');
    expect(DICTIONARY.fr['profile.noGames']).toContain(tags['og:description']);
  });

  it('entre deux saisons, dit qu’aucune saison n’est en cours', async () => {
    servePlayer({ season_name: null, rating: null, tier: null });

    const tags = await tagsOf(await askPlayer());

    expect(tags['og:description']).toBe(DICTIONARY.fr['lb.season.none']);
  });

  it('de l’ancien lien d’un joueur fusionné, montre le joueur qui le remplace', async () => {
    serveViews({
      player_profile_view: [aPlayer()],
      players: [{ id: MERGED_ID, merged_into: PLAYER_ID }],
    });

    const tags = await tagsOf(await askPlayer(MERGED_ID));

    expect(tags['og:title']).toBe('Lanterne');
    expect(tags['og:url']).toBe(`https://arrakard.example/player/${PLAYER_ID}`);
  });

  it.each(['bronze', 'silver', 'gold', 'elite'] as const)(
    'nomme le palier « %s » comme le site',
    async (tier) => {
      servePlayer({ rating: 75, tier });

      const tags = await tagsOf(await askPlayer());

      expect(tags['og:description']).toBe(`Note 75 · ${DICTIONARY.fr[`tier.${tier}`]}`);
    },
  );
});

describe('sans aperçu', () => {
  // La fonction écrit la raison d'une panne dans les journaux de Vercel.
  beforeEach(() => {
    vi.spyOn(console, 'error').mockReturnValue(undefined);
  });

  /** Discord ne montre rien d'une réponse qui n'est pas un succès. */
  async function expectNoPreview(response: Response, status: number) {
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await tagsOf(response)).toEqual({});
  }

  it('un récap inconnu', async () => {
    serve({});

    await expectNoPreview(await ask(), 404);
  });

  it('un récap d’une autre organisation', async () => {
    serve({}, aRecap({ organization_id: '10000000-0000-4000-8000-000000000002' }));

    await expectNoPreview(await ask(), 404);
  });

  it('un récap dont l’édition est archivée', async () => {
    serveViews({ recap_view: [aRecap()] });

    await expectNoPreview(await ask(), 404);
  });

  it('un événement inconnu, ou archivé', async () => {
    serveViews({ recap_view: [aRecap()] });

    await expectNoPreview(await askEvent(), 404);
  });

  it('un joueur inconnu', async () => {
    serveViews({});

    await expectNoPreview(await askPlayer(), 404);
  });

  it('un joueur d’une autre organisation', async () => {
    servePlayer({ organization_id: '10000000-0000-4000-8000-000000000002' });

    await expectNoPreview(await askPlayer(), 404);
  });

  it('un joueur archivé, masqué du site', async () => {
    servePlayer({ archived: true });

    await expectNoPreview(await askPlayer(), 404);
  });

  it('un joueur dont les fusions tournent en rond', async () => {
    const other = '40000000-0000-4000-8000-000000000003';
    const calls = serveViews({
      players: [
        { id: MERGED_ID, merged_into: other },
        { id: other, merged_into: MERGED_ID },
      ],
    });
    // Sans garde, la lecture ne finirait jamais : la base finit par ne plus répondre.
    const answer = fetch;
    vi.stubGlobal('fetch', (input: string, init?: RequestInit) =>
      calls.length > 20 ? Promise.reject(new Error('Sans fin')) : answer(input, init),
    );

    await expectNoPreview(await askPlayer(MERGED_ID), 404);
  });

  it.each(['', 'team', 'constructor'])('une page sans aperçu (« %s »)', async (name) => {
    const calls = serve({}, aRecap());

    await expectNoPreview(await askFor(name, PUBLICATION_ID), 404);

    expect(calls).toEqual([]);
  });

  it.each(['', 'pas-un-uuid', `${PUBLICATION_ID}&select=*`])(
    'une adresse mal formée (« %s »), sans appeler la base',
    async (id) => {
      const calls = serve({}, aRecap());

      await expectNoPreview(await ask(id), 404);

      expect(calls).toEqual([]);
    },
  );

  it('une organisation introuvable : le site est mal réglé, le récap n’est pas en cause', async () => {
    vi.stubEnv('VITE_ORGANIZATION_SLUG', 'inconnue');
    serve({}, aRecap());

    await expectNoPreview(await ask(), 503);
  });

  it('une base injoignable', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));

    await expectNoPreview(await ask(), 503);
  });

  it('une base qui répond par une erreur', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(Response.json({ message: 'Vue inconnue' }, { status: 404 })),
    );

    await expectNoPreview(await ask(), 503);
  });

  it('une base qui ne répond pas à temps', async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
    vi.stubGlobal(
      'fetch',
      (_: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            reject(new DOMException('Trop long', 'TimeoutError'));
          });
        }),
    );

    const response = ask();
    deadline.abort();

    await expectNoPreview(await response, 503);
    // Un seul délai pour toute la lecture, bien sous les 10 secondes de Discord.
    expect(timeout.mock.calls).toEqual([[5000]]);
  });
});
