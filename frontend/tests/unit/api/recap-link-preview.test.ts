import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '#api/recap-link-preview.ts';
import { supabaseConfig } from '#src/data/supabase-config.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const PUBLICATION_ID = '30000000-0000-4000-8000-000000000001';

const aRecap = (row: Readonly<Record<string, unknown>> = {}) => ({
  publication_id: PUBLICATION_ID,
  edition_name: 'LAN d’été',
  winner_team: 'Vortex',
  emptied: false,
  ...row,
});

const ORGANIZATION_ID = '10000000-0000-4000-8000-000000000001';

/**
 * Une base où l'organisation `arrakis` a ces récaps. Elle applique les filtres
 * demandés (`colonne=eq.valeur`). Rend les appels reçus.
 */
function serve(...recaps: readonly Readonly<Record<string, unknown>>[]) {
  const tables = new Map<string, readonly Readonly<Record<string, unknown>>[]>([
    ['organizations', [{ id: ORGANIZATION_ID, slug: 'arrakis' }]],
    ['recap_view', recaps.map((recap) => ({ organization_id: ORGANIZATION_ID, ...recap }))],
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
const ask = (id = PUBLICATION_ID) =>
  GET(
    new Request(
      `http://arrakard.example/api/recap-link-preview?${new URLSearchParams({ id }).toString()}`,
    ),
  );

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
    serve(aRecap());

    const response = await ask();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await tagsOf(response)).toEqual({
      'og:type': 'website',
      'og:site_name': 'Arrakard',
      'og:url': `https://arrakard.example/recap/${PUBLICATION_ID}`,
      'og:title': 'LAN d’été',
      'og:description': 'Vainqueur\u00a0: Vortex',
      'og:image': 'https://arrakard.example/recap-link-preview.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'Arrakard, récap',
      'twitter:card': 'summary_large_image',
    });
  });

  it('donne une image que le site sert, à la taille annoncée', async () => {
    serve(aRecap());

    const tags = await tagsOf(await ask());

    const png = readFileSync(`public${new URL(tags['og:image'] ?? '').pathname}`);
    // Un PNG écrit sa largeur puis sa hauteur à partir du 17e octet.
    expect(String(png.readUInt32BE(16))).toBe(tags['og:image:width']);
    expect(String(png.readUInt32BE(20))).toBe(tags['og:image:height']);
  });

  it('dit seulement « Récap » sans vainqueur', async () => {
    serve(aRecap({ winner_team: null }));

    const tags = await tagsOf(await ask());

    expect(tags['og:description']).toBe('Récap');
  });

  it('écrit tels quels les guillemets, « < » et « & » d’un nom, sans casser la page', async () => {
    const editionName = `"><script>alert('1')</script> & Cie &quot;`;
    const winnerTeam = `L'équipe "A" <b>&amp;`;
    serve(aRecap({ edition_name: editionName, winner_team: winnerTeam }));

    const response = await ask();
    const html = await response.clone().text();
    const tags = await tagsOf(response);

    expect(html).not.toContain('<script');
    expect(tags['og:title']).toBe(editionName);
    expect(tags['og:description']).toBe(`Vainqueur\u00a0: ${winnerTeam}`);
  });

  it('suit une correction : rien n’est gardé d’une lecture à l’autre', async () => {
    serve(aRecap());
    const before = await ask();
    serve(aRecap({ winner_team: 'Spirale' }));

    const after = await ask();

    expect((await tagsOf(before))['og:description']).toContain('Vortex');
    expect((await tagsOf(after))['og:description']).toContain('Spirale');
    expect(after.headers.get('cache-control')).toBe('no-store');
  });

  it('lit la même base que le site, avec sa clé publique', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://base.example/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'sb_publishable_essai');
    const calls = serve(aRecap());

    await ask();

    expect(calls.map(({ url }) => url.origin + url.pathname)).toEqual([
      'https://base.example/rest/v1/organizations',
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
    const calls = serve(aRecap());

    await ask();

    expect(calls[0]?.url.href.startsWith(`${api}/rest/v1/`)).toBe(true);
    expect(calls[0]?.url.searchParams.get('slug')).toBe(`eq.${organizationSlug}`);
    expect(calls[0]?.headers.get('apikey')).toBe(key);
  });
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
    serve();

    await expectNoPreview(await ask(), 404);
  });

  it('un récap d’une autre organisation', async () => {
    serve(aRecap({ organization_id: '10000000-0000-4000-8000-000000000002' }));

    await expectNoPreview(await ask(), 404);
  });

  it('un récap vidé de ses matchs', async () => {
    serve(aRecap({ emptied: true }));

    await expectNoPreview(await ask(), 404);
  });

  it.each(['', 'pas-un-uuid', `${PUBLICATION_ID}&select=*`])(
    'une adresse mal formée (« %s »), sans appeler la base',
    async (id) => {
      const calls = serve(aRecap());

      await expectNoPreview(await ask(id), 404);

      expect(calls).toEqual([]);
    },
  );

  it('une organisation introuvable : le site est mal réglé, le récap n’est pas en cause', async () => {
    vi.stubEnv('VITE_ORGANIZATION_SLUG', 'inconnue');
    serve(aRecap());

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
