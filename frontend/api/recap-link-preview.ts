/// <reference types="node" />

/*
 * L'aperçu de lien d'un récap (ADR 0057) : une page qui ne contient que les balises
 * que le robot de Discord lit. `vercel.json` n'y envoie que lui.
 *
 * Vercel fait une adresse publique de chaque fichier de ce dossier, et le compile à
 * part : tout tient donc ici, sans import. Ce qui est recopié du site le dit.
 */

/** Discord abandonne au bout de 10 secondes, réveil de la fonction compris. */
const TIMEOUT_MS = 5000;

/** Le même contrôle que `UUID` dans `supabase-source.ts`. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ce que l'aperçu lit d'une ligne de la vue `recap_view`. */
interface RecapRow {
  readonly edition_name: string;
  readonly winner_team: string | null;
  readonly emptied?: boolean;
}

export async function GET(request: Request): Promise<Response> {
  const { host, searchParams } = new URL(request.url);
  const id = searchParams.get('id') ?? '';
  if (!UUID.test(id)) return page(404);

  try {
    const recap = await readRecap(id);
    if (!recap || recap.emptied === true) return page(404);
    // Vercel donne ici une adresse en `http`, alors que le site est en `https`.
    return page(200, tagsOf(recap, id, `https://${host}`));
  } catch (error) {
    // Sans ce filet, Vercel laisserait Discord sans réponse. La raison va dans ses journaux.
    console.error('Aperçu de lien : la base n’a pas répondu.', error);
    return page(503);
  }
}

/** La même lecture que `loadRecap` dans `supabase-source.ts`, avec les mêmes variables. */
async function readRecap(id: string): Promise<RecapRow | undefined> {
  const api = (process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY ?? 'sb_publishable_local';
  const slug = process.env.VITE_ORGANIZATION_SLUG ?? 'arrakis';
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  const read = async (view: string, filters: Record<string, string>): Promise<unknown[]> => {
    const query = new URLSearchParams({ select: '*', ...filters }).toString();
    const response = await fetch(`${api}/rest/v1/${view}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal,
    });
    if (!response.ok) throw new Error(`${view} : réponse ${String(response.status)}`);
    return (await response.json()) as unknown[];
  };

  const [organization] = (await read('organizations', { select: 'id', slug: `eq.${slug}` })) as {
    readonly id: string;
  }[];
  if (!organization) throw new Error(`Organisation « ${slug} » introuvable.`);
  const [recap] = (await read('recap_view', {
    organization_id: `eq.${organization.id}`,
    publication_id: `eq.${id}`,
  })) as RecapRow[];
  return recap;
}

const tagsOf = (recap: RecapRow, id: string, site: string): Record<string, string> => ({
  'og:type': 'website',
  'og:site_name': 'Arrakard',
  'og:url': `${site}/recap/${id}`,
  'og:title': recap.edition_name,
  'og:description': recap.winner_team === null ? 'Récap' : `Vainqueur\u00a0: ${recap.winner_team}`,
  'og:image': `${site}/recap-link-preview.png`,
  'og:image:width': '1200',
  'og:image:height': '630',
  'og:image:alt': 'Arrakard, récap',
  // Sans elle, Discord réduit l'image à une vignette.
  'twitter:card': 'summary_large_image',
});

/** Sans balises, Discord n'affiche rien. Rien n'est gardé : une correction se voit au partage suivant. */
function page(status: 200 | 404 | 503, tags: Record<string, string> = {}): Response {
  const metas = Object.entries(tags).map(([name, content]) => {
    const attribute = name.startsWith('og:') ? 'property' : 'name';
    return `<meta ${attribute}="${name}" content="${escapeHtml(content)}">`;
  });
  const html = ['<!doctype html>', '<html lang="fr">', '<meta charset="utf-8">', ...metas, ''];
  return new Response(html.join('\n'), {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
