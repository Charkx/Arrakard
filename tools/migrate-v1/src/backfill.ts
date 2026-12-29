import type { Facts } from '@arrakis/backend/domain';
import type { ProjectionRows } from '@arrakis/backend/infrastructure';
import { planPublications } from './publications.ts';
import { PRODUCTION_SLUG } from './rekey.ts';
import type { V2Publication } from './v2.ts';

/** Les publications qui manquent aux matchs publiés, avec les règles de l'ADR 0045. */
export function missingPublications(
  { editions, matches, publications }: Pick<Facts, 'editions' | 'matches' | 'publications'>,
  matchdayOf: ReadonlyMap<string, number | null>,
): V2Publication[] {
  const alreadyIn = new Set(publications.flatMap((p) => p.matchIds));
  const designated = new Set(
    publications.filter((p) => p.designatesEventMvp).map((p) => p.editionId),
  );
  const missing = planPublications(
    editions,
    matches
      .filter((m) => !alreadyIn.has(m.id))
      .map((m) => ({
        id: m.id,
        edition_id: m.editionId,
        match_number: m.matchNumber,
        journee: matchdayOf.get(m.id) ?? null,
      })),
    ({ id, eventMvpPlayerId }) => eventMvpPlayerId !== undefined && !designated.has(id),
  );
  const existing = new Set(publications.map((p) => p.id));
  const clash = missing.find((p) => existing.has(p.id));
  if (clash) {
    throw new Error(
      `Édition ${clash.edition_id} : une journée a déjà sa publication de la v1, mais pas tous ses matchs. Rien n’est ajouté.`,
    );
  }
  return missing;
}

/** Les deux projections qui portent une note ou un palier. */
type RatingRows = Pick<ProjectionRows, 'player_season_ratings' | 'player_edition_history'>;

/** Une note, avec son palier et ses sous-notes, qui n'est plus la même. Null : elle n'existe pas. */
export interface RatingChange {
  /** Le joueur et la saison ou l'édition, par leurs identifiants : jamais de pseudo. */
  readonly of: string;
  readonly before: string | null;
  readonly after: string | null;
}

/** Tout ce qui change entre deux calculs des notes et des paliers. */
export function ratingChanges(before: RatingRows, after: RatingRows): RatingChange[] {
  const old = describeRatings(before);
  const current = describeRatings(after);
  return [...new Set([...old.keys(), ...current.keys()])]
    .map((of) => ({ of, before: old.get(of) ?? null, after: current.get(of) ?? null }))
    .filter((change) => change.before !== change.after);
}

const describeRatings = (rows: RatingRows): ReadonlyMap<string, string> =>
  new Map([
    ...rows.player_season_ratings.map((r): [string, string] => [
      `joueur ${String(r.player_id)}, saison ${String(r.season_id)}`,
      `note ${String(r.rating)}, palier ${String(r.tier)}, sous-notes ${[r.impact, r.consistency, r.clutch].join(' / ')}`,
    ]),
    ...rows.player_edition_history.map((h): [string, string] => [
      `joueur ${String(h.player_id)}, édition ${String(h.edition_id)}`,
      `historique de note ${String(h.career_rating)}`,
    ]),
  ]);

/** Ce que la frise fait bouger dans l'album : elle grandit avec les publications. */
export interface SeasonChanges {
  readonly rewards: number;
  readonly reviews: number;
}

type SeasonRows = Pick<ProjectionRows, 'season_rewards' | 'season_reviews'>;

/** Combien de récompenses et de bilans de saison changent ou apparaissent entre deux calculs. */
export const seasonChanges = (before: SeasonRows, after: SeasonRows): SeasonChanges => ({
  rewards: changedRows(before.season_rewards, after.season_rewards),
  reviews: changedRows(before.season_reviews, after.season_reviews),
});

function changedRows(before: readonly object[], after: readonly object[]): number {
  const notIn = (rows: readonly object[], others: readonly object[]) => {
    const known = new Set(others.map((row) => JSON.stringify(row)));
    return rows.filter((row) => !known.has(JSON.stringify(row))).length;
  };
  // Une ligne changée manque des deux côtés : elle ne compte qu'une fois.
  return Math.max(notIn(before, after), notIn(after, before));
}

export const BACKFILL_USAGE =
  'Usage : publications [--organization=arrakis-essai] [--write] [--confirm-hosted]';

export interface BackfillArgs {
  readonly slug: string;
  /** Écrire. Sans cette option, la commande fait un essai à blanc. */
  readonly write: boolean;
  readonly confirmHosted: boolean;
}

/** Lit les arguments de la commande, ou rend `undefined` au moindre doute : elle peut écrire en ligne. */
export function parseBackfillArgs(args: readonly string[]): BackfillArgs | undefined {
  let parsed: BackfillArgs = { slug: PRODUCTION_SLUG, write: false, confirmHosted: false };
  for (const arg of args) {
    const slug = /^--organization=(.+)$/.exec(arg)?.[1];
    if (slug !== undefined) parsed = { ...parsed, slug };
    else if (arg === '--write') parsed = { ...parsed, write: true };
    else if (arg === '--confirm-hosted') parsed = { ...parsed, confirmHosted: true };
    else return undefined;
  }
  return parsed;
}

/** Ce que la commande a trouvé dans une organisation, et ce qu'elle y ajoute. */
export interface Backfill {
  readonly editions: readonly {
    readonly id: string;
    readonly name: string;
    readonly date: string;
  }[];
  readonly publishedMatchCount: number;
  readonly draftCount: number;
  readonly missing: readonly V2Publication[];
  /** Ce que le recalcul change aux notes et aux paliers. S'il y en a, rien ne s'écrit. */
  readonly ratingChanges: readonly RatingChange[];
  /** Ce qu'il change à l'album : attendu, et annoncé. */
  readonly seasonChanges: SeasonChanges;
}

const matchCount = (publications: readonly V2Publication[]): number =>
  publications.reduce((count, p) => count + p.match_ids.length, 0);

/** Le résultat de la commande, en texte. */
export function formatBackfill(backfill: Backfill): string {
  const { editions, publishedMatchCount, draftCount, missing } = backfill;
  const counts = [
    `${String(publishedMatchCount)} match(s) publié(s), dont ${String(matchCount(missing))} sans publication.`,
    `${String(draftCount)} match(s) en brouillon : ils le restent.`,
    '',
  ];
  if (missing.length === 0) {
    return [...counts, 'Rien à ajouter : chaque match publié est déjà dans une publication.'].join(
      '\n',
    );
  }

  const byEdition = Map.groupBy(missing, (p) => p.edition_id);
  return [
    ...counts,
    `${String(missing.length)} publication(s) à ajouter :`,
    ...editions.flatMap(({ id, name, date }) => {
      const own = byEdition.get(id);
      if (!own) return [];
      return `  - ${date}, ${name} : ${String(own.length)} publication(s), ${String(matchCount(own))} match(s)`;
    }),
    '',
    ...formatRatingChanges(backfill.ratingChanges),
    `Dans l’album, ${String(backfill.seasonChanges.rewards)} récompense(s) et ${String(backfill.seasonChanges.reviews)} bilan(s) de saison changent : ils se lisent sur la frise, qui remonte plus loin.`,
  ].join('\n');
}

function formatRatingChanges(changes: readonly RatingChange[]): string[] {
  if (changes.length === 0) return ['Aucune note ni aucun palier ne change.'];
  return [
    `${String(changes.length)} note(s) changeraient. Tant que c’est le cas, rien n’est écrit :`,
    ...changes.map(
      ({ of, before, after }) => `  - ${of} : ${before ?? 'aucune'} → ${after ?? 'aucune'}`,
    ),
    '',
    'Une publication ne change aucune note. Ces écarts viennent donc d’un calcul en retard ou',
    'différent dans la base : le code de ce dossier n’est pas celui qui a calculé ses notes.',
  ];
}
