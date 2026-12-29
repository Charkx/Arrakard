import { recomputeProjections } from '@arrakis/backend/application';
import {
  FACT_TABLES,
  LOCAL_DATABASE_URL,
  postgresRecomputePorts,
} from '@arrakis/backend/infrastructure';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { backfillPublications } from '#src/backfill-publications.ts';
import { loadPlan } from '#src/load.ts';
import { planMigration } from '#src/plan.ts';
import { fingerprint, removeOrganization } from '#support/db.ts';
import { demoBackupCopy } from '#support/demo-backup.ts';

/** L'ajout des publications de la v1, sur la base locale, dans une organisation à lui. */
const ORGANIZATION = { slug: 'essai-publications', name: 'Essai des publications' };
const DRY_RUN = { write: false };
const WRITE = { write: true };
/** Une publication faite dans la v2, après l'arrêt de la v1. */
const V2_PUBLICATION = '00000000-0000-4000-8000-0000000299aa';

const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });
// Une copie : la base locale peut déjà contenir la démonstration d'origine.
const plan = planMigration(demoBackupCopy(4));

let organizationId: string;
/** L'organisation telle que l'outil de migration la remplit aujourd'hui, publications comprises. */
let migrated: string;

const contentOfBase = () => fingerprint(sql, ORGANIZATION.slug);
const recompute = () =>
  sql.begin((tx) => recomputeProjections(postgresRecomputePorts(tx), organizationId));

/** Les lignes des tables de faits, sauf les publications. */
const factsOfBase = async () =>
  (await contentOfBase())
    .split('\n')
    .filter((print) =>
      FACT_TABLES.some((table) => table !== 'publications' && print.startsWith(`${table}:`)),
    );

/** Remet l'organisation dans l'état de la base en ligne : remplie, sans aucune publication. */
beforeEach(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  ({ organizationId } = await loadPlan(sql, plan, ORGANIZATION, { replace: true }));
  migrated = await contentOfBase();
  await sql`delete from publications where organization_id = ${organizationId}`;
  await recompute();
});

afterAll(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  await sql.end();
});

/**
 * Ajoute à une édition de la v1, copiés de l'un de ses matchs, un match publié dans la v2 et un
 * brouillon.
 */
async function recordTwoMatchesSince(): Promise<{ published: string; draft: string }> {
  const [source] = await sql<{ id: string; edition_id: string; last_number: number }[]>`
    select m.id, m.edition_id,
           (select max(match_number) from matches where edition_id = m.edition_id) as last_number
    from matches m where m.organization_id = ${organizationId} order by m.id limit 1`;
  if (!source) throw new Error('La sauvegarde de démonstration n’a aucun match.');
  const copy = async (rank: number, draft: boolean) => {
    const [match] = await sql<{ id: string }[]>`
      insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, draft)
      select organization_id, edition_id, ${source.last_number + rank}::int, winner_team, duration_seconds, ${draft}::boolean
      from matches where id = ${source.id}
      returning id`;
    if (!match) throw new Error('Match non copié.');
    await sql`
      insert into performances (organization_id, match_id, line, side, player_id, team, role,
                                champion, result, kills, deaths, assists, gold)
      select organization_id, ${match.id}::uuid, line, side, player_id, team, role,
             champion, result, kills, deaths, assists, gold
      from performances where match_id = ${source.id}`;
    return match.id;
  };
  const published = await copy(1, false);
  const draft = await copy(2, true);
  await sql`
    insert into publications (id, organization_id, edition_id, published_at, match_ids)
    values (${V2_PUBLICATION}, ${organizationId}, ${source.edition_id}, '2026-12-01T20:00:00Z',
            ${[published]}::uuid[])`;
  await recompute();
  return { published, draft };
}

/** Une note écrite par un autre calcul que celui de ce dossier. */
const writeForeignRating = () => sql`
  update player_season_ratings set rating = 99
  where (season_id, player_id) = (
    select season_id, player_id from player_season_ratings
    where organization_id = ${organizationId} and rating < 99
    order by season_id, player_id limit 1)`;

describe('ajouter les publications qui manquent aux éditions de la v1', () => {
  it('l’essai à blanc dit ce qui serait ajouté, sans rien écrire', async () => {
    const before = await contentOfBase();

    const { missing, ratingChanges } = await backfillPublications(sql, ORGANIZATION.slug, DRY_RUN);

    expect(missing.map((p) => p.id).sort()).toEqual(plan.rows.publications.map((p) => p.id).sort());
    expect(ratingChanges).toEqual([]);
    expect(await contentOfBase()).toBe(before);
  });

  it('donne exactement la base que la migration remplit aujourd’hui, récaps et frise compris', async () => {
    expect(await contentOfBase()).not.toBe(migrated);

    await backfillPublications(sql, ORGANIZATION.slug, WRITE);

    expect(await contentOfBase()).toBe(migrated);
  });

  it('relancée, elle n’ajoute rien', async () => {
    await backfillPublications(sql, ORGANIZATION.slug, WRITE);
    const before = await contentOfBase();

    const { missing } = await backfillPublications(sql, ORGANIZATION.slug, WRITE);

    expect(missing).toEqual([]);
    expect(await contentOfBase()).toBe(before);
  });

  it('laisse intacts les matchs saisis depuis et les autres faits ; un brouillon reste un brouillon', async () => {
    const { published, draft } = await recordTwoMatchesSince();
    const factsBefore = await factsOfBase();
    const v2Publication = () => sql`select * from publications where id = ${V2_PUBLICATION}`;
    const v2PublicationBefore = [...(await v2Publication())];

    const { draftCount, ratingChanges } = await backfillPublications(sql, ORGANIZATION.slug, WRITE);

    expect(await factsOfBase()).toEqual(factsBefore);
    expect([...(await v2Publication())]).toEqual(v2PublicationBefore);
    expect(ratingChanges).toEqual([]);
    expect(draftCount).toBe(1);
    // Chaque match publié est dans une publication et une seule ; le brouillon, dans aucune.
    const publications = await sql<{ match_ids: string[] }[]>`
      select match_ids from publications where organization_id = ${organizationId}`;
    const inPublications = publications.flatMap((p) => p.match_ids);
    const publicMatches = await sql<{ id: string }[]>`
      select id from matches where organization_id = ${organizationId} and not draft`;
    expect(inPublications.toSorted()).toEqual(publicMatches.map((m) => m.id).sort());
    expect(inPublications).toContain(published);
    expect(inPublications).not.toContain(draft);
  });

  it('l’essai à blanc montre une note qui changerait', async () => {
    await writeForeignRating();

    const { ratingChanges } = await backfillPublications(sql, ORGANIZATION.slug, DRY_RUN);

    expect(ratingChanges).toHaveLength(1);
  });

  it('si une note doit changer, elle s’arrête et n’écrit rien', async () => {
    await writeForeignRating();
    const before = await contentOfBase();

    await expect(backfillPublications(sql, ORGANIZATION.slug, WRITE)).rejects.toThrow(
      '1 note(s) changeraient',
    );

    expect(await contentOfBase()).toBe(before);
  });

  it('n’annonce rien : aucun déclencheur ne suit une publication, aucune annonce au journal', async () => {
    await backfillPublications(sql, ORGANIZATION.slug, WRITE);

    // Les déclencheurs internes sont ceux des clés étrangères.
    const triggers = await sql`
      select tgname from pg_trigger where tgrelid = 'publications'::regclass and not tgisinternal`;
    const log =
      await sql`select command from command_log where organization_id = ${organizationId}`;
    expect([...triggers]).toEqual([]);
    expect([...log]).toEqual([]);
  });

  it('refuse une organisation inconnue, au lieu de dire que tout va bien', async () => {
    await expect(backfillPublications(sql, 'nulle-part', DRY_RUN)).rejects.toThrow('nulle-part');
  });
});
