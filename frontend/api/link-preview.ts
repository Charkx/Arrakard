/// <reference types="node" />

/*
 * L'aperçu de lien d'un événement, d'un récap ou d'une fiche de joueur (ADR 0057) : une page qui ne
 * contient que les balises que le robot de Discord lit. `vercel.json` n'y envoie que lui.
 *
 * Vercel fait une adresse publique de chaque fichier de ce dossier, et le compile à
 * part : tout tient donc ici, sans import. Ce qui est recopié du site le dit.
 */

/** Discord abandonne au bout de 10 secondes, réveil de la fonction compris. */
const TIMEOUT_MS = 5000;

/** Le même contrôle que `UUID` dans `src/data/supabase/common/api.ts`. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ce que l'aperçu lit d'une ligne de la vue `recap_view`. */
interface RecapRow {
  readonly publication_id: string;
  readonly edition_id: string;
  readonly emptied?: boolean;
}

/** Ce que l'aperçu lit d'une ligne de la vue `editions_view`. */
interface EditionRow {
  readonly name: string;
  /** AAAA-MM-JJ. */
  readonly date: string;
  readonly type: string;
  /** Pour un événement externe : la victoire déclarée par l'admin. */
  readonly arrakis_won: boolean | null;
  /** Les manches publiées de la finale, dans l'ordre. */
  readonly final_games: readonly { readonly winner_team: string }[];
}

/** Ce que l'aperçu lit d'une ligne de la vue `player_profile_view`. */
interface PlayerRow {
  readonly nickname: string;
  /** Null entre deux saisons. */
  readonly season_name: string | null;
  /** Null sans partie dans la saison active. */
  readonly rating: number | null;
  /** Null comme la note. */
  readonly tier: keyof typeof TIERS | null;
}

/** Le joueur conservé après une fusion (ADR 0034) ; null pour un joueur qui n'a pas été fusionné. */
interface MergedRow {
  readonly merged_into: string | null;
}

/** Les mots de `tier.*` dans le dictionnaire du site, en français. */
const TIERS = { bronze: 'Bronze', silver: 'Argent', gold: 'Or', elite: 'Élite' };

/** Ce qui change d'un aperçu à l'autre. */
interface Preview {
  /** L'adresse de la page sur le site. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** Un PNG de `frontend/public`, de 1200 × 630. */
  readonly image: string;
  readonly imageAlt: string;
}

/** Lit une vue publique, limitée à l'organisation du site. */
type Read = <Row>(view: string, filters: Record<string, string>) => Promise<readonly Row[]>;

/** L'aperçu de chaque `page` que `vercel.json` demande ; null : rien à montrer. */
const PREVIEWS = new Map<
  string,
  (read: Read, id: string, query: URLSearchParams) => Promise<Preview | null>
>([
  ['recap', recapPreview],
  ['event', (read, id, query) => eventPreview(read, id, query.get('recap'))],
  ['player', (read, id) => playerPreview(read, id)],
]);

export async function GET(request: Request): Promise<Response> {
  const { host, searchParams } = new URL(request.url);
  const id = searchParams.get('id') ?? '';
  const previewOf = PREVIEWS.get(searchParams.get('page') ?? '');
  if (!previewOf || !UUID.test(id)) return page(404);

  try {
    const preview = await previewOf(await openOrganization(), id, searchParams);
    // Vercel donne ici une adresse en `http`, alors que le site est en `https`.
    return preview ? page(200, tagsOf(preview, `https://${host}`)) : page(404);
  } catch (error) {
    // Sans ce filet, Vercel laisserait Discord sans réponse. La raison va dans ses journaux.
    console.error('Aperçu de lien : la base n’a pas répondu.', error);
    return page(503);
  }
}

/** L'ancienne adresse d'un récap, celle des annonces déjà parties : sa page est celle de l'édition. */
async function recapPreview(read: Read, id: string): Promise<Preview | null> {
  const [recap] = await read<RecapRow>('recap_view', { select: '*', publication_id: `eq.${id}` });
  return recap ? eventPreview(read, recap.edition_id, recap.publication_id) : null;
}

/** La page d'un événement : son vainqueur, sinon qu'il a un récap, sinon sa date. */
async function eventPreview(
  read: Read,
  id: string,
  recapId: string | null,
): Promise<Preview | null> {
  const [[edition], recaps] = await Promise.all([
    read<EditionRow>('editions_view', {
      select: 'name,date,type,arrakis_won,final_games',
      edition_id: `eq.${id}`,
    }),
    read<RecapRow>('recap_view', { select: '*', edition_id: `eq.${id}` }),
  ]);
  if (!edition) return null;
  const kept = recaps.filter((recap) => recap.emptied !== true);
  const shown = kept.find((recap) => recap.publication_id === recapId);
  const winner = winnerOf(edition);
  const unwon = kept.length > 0 ? 'Récap' : dateText(edition.date);
  return {
    // La même adresse que `recapPath` dans `src/shared/recap/recap.ts`.
    path: `/event/${id}${shown ? `?recap=${shown.publication_id}` : ''}`,
    title: edition.name,
    description: winner === null ? unwon : `Vainqueur\u00a0: ${winner}`,
    ...(kept.length > 0 ? RECAP_IMAGE : SITE_IMAGE),
  };
}

/** La même règle que `winnerLabel` dans `src/shared/winner-label.ts`. */
function winnerOf({ type, arrakis_won, final_games }: EditionRow): string | null {
  if (type === 'external_event' || type === 'external_lan') {
    // `community.name` dans le dictionnaire du site.
    return arrakis_won === true ? 'Arrakis' : null;
  }
  return final_games.at(-1)?.winner_team ?? null;
}

const RECAP_IMAGE = { image: '/recap-link-preview.png', imageAlt: 'Arrakard, récap' };

const SITE_IMAGE = { image: '/link-preview.png', imageAlt: 'Arrakard' };

const dateText = (date: string): string =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));

/**
 * La même lecture que `loadPlayer` dans `src/data/supabase/player.ts`. L'ancien lien d'un
 * joueur fusionné montre le joueur conservé, comme sur le site.
 */
async function playerPreview(
  read: Read,
  id: string,
  mergedFrom: readonly string[] = [],
): Promise<Preview | null> {
  // La base n'interdit pas des fusions qui tournent en rond : on ne revient pas en arrière.
  if (mergedFrom.includes(id)) return null;
  const [player] = await read<PlayerRow>('player_profile_view', {
    select: 'nickname,season_name,rating,tier',
    player_id: `eq.${id}`,
    // Un joueur archivé est masqué des pages publiques (glossaire).
    archived: 'eq.false',
  });
  if (!player) {
    const [merged] = await read<MergedRow>('players', { select: 'merged_into', id: `eq.${id}` });
    return merged?.merged_into
      ? playerPreview(read, merged.merged_into, [...mergedFrom, id])
      : null;
  }
  return {
    path: `/player/${id}`,
    title: player.nickname,
    description: ratingText(player),
    ...SITE_IMAGE,
  };
}

/** Sa note de saison ; sans elle, les mots de sa fiche (`lb.season.none`, `profile.noGames`). */
function ratingText({ season_name, rating, tier }: PlayerRow): string {
  if (season_name === null) return 'Aucune saison en cours';
  if (rating === null || tier === null) return 'Pas encore de partie cette saison';
  return `Note ${rating} · ${TIERS[tier]}`;
}

/** Trouve l'organisation du site, avec les mêmes variables que lui, et de quoi lire ses vues. */
async function openOrganization(): Promise<Read> {
  const api = (process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY ?? 'sb_publishable_local';
  const slug = process.env.VITE_ORGANIZATION_SLUG ?? 'arrakis';
  // Un seul délai pour toutes les lectures.
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  const read: Read = async <Row>(view: string, filters: Record<string, string>) => {
    const query = new URLSearchParams(filters).toString();
    const response = await fetch(`${api}/rest/v1/${view}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal,
    });
    if (!response.ok) throw new Error(`${view} : réponse ${String(response.status)}`);
    return (await response.json()) as readonly Row[];
  };

  const [organization] = await read<{ readonly id: string }>('organizations', {
    select: 'id',
    slug: `eq.${slug}`,
  });
  if (!organization) throw new Error(`Organisation « ${slug} » introuvable.`);
  return (view, filters) => read(view, { ...filters, organization_id: `eq.${organization.id}` });
}

const tagsOf = (preview: Preview, site: string): Record<string, string> => ({
  'og:type': 'website',
  'og:site_name': 'Arrakard',
  'og:url': site + preview.path,
  'og:title': preview.title,
  'og:description': preview.description,
  'og:image': site + preview.image,
  'og:image:width': '1200',
  'og:image:height': '630',
  'og:image:alt': preview.imageAlt,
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
