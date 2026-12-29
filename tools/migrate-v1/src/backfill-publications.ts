import { recomputeProjections, toPublicationFact } from '@arrakis/backend/application';
import { project } from '@arrakis/backend/domain';
import {
  postgresRecomputePorts,
  readFacts,
  readProjectionRows,
  toProjectionRows,
  writeFacts,
  type FactTableRows,
} from '@arrakis/backend/infrastructure';
import type { Sql } from 'postgres';
import {
  formatBackfill,
  missingPublications,
  ratingChanges,
  seasonChanges,
  type Backfill,
} from './backfill.ts';

/** Aucune ligne, dans aucune table de faits : `writeFacts` n'écrit que ce qu'on y ajoute. */
const NO_FACTS: FactTableRows = {
  seasons: [],
  teams: [],
  players: [],
  player_aliases: [],
  team_memberships: [],
  editions: [],
  matches: [],
  performances: [],
  publications: [],
  scheduled_matches: [],
  patch_notes: [],
  edition_participants: [],
  card_customizations: [],
  registrations: [],
};

/**
 * Ajoute les publications qui manquent aux éditions de la v1 d'une organisation, puis recalcule
 * ses projections (ADR 0045). Sans `write`, c'est un essai à blanc : la transaction est en lecture
 * seule, et Postgres y refuse toute écriture.
 *
 * Un match publié sans publication vient toujours de la v1 : dans la v2, `publishEdition` rend un
 * match public et écrit sa publication dans la même transaction. La seule écriture sur les faits
 * est l'ajout de lignes à `publications` : c'est elle qui cite ses matchs, qui ne changent pas.
 *
 * Tout se fait dans une transaction, sous le verrou de l'organisation (ADR 0009). Si une note ou
 * un palier change, une erreur annule tout. Rien ne part sur Discord : seul `publishAndAnnounce`
 * y écrit, et cet outil ne l'appelle pas (ADR 0046).
 */
export async function backfillPublications(
  sql: Sql,
  slug: string,
  { write }: { readonly write: boolean },
): Promise<Backfill> {
  return sql.begin(
    write ? 'read write' : 'isolation level repeatable read read only',
    async (tx) => {
      const [organization] = await tx<{ id: string }[]>`
        select id from organizations where slug = ${slug} ${write ? tx`for update` : tx``}`;
      if (!organization)
        throw new Error(`L’organisation « ${slug} » n’existe pas dans cette base.`);
      const organizationId = organization.id;

      const facts = await readFacts(tx, organizationId);
      const matches = await tx<{ id: string; matchday: number | null; draft: boolean }[]>`
        select id, matchday, draft from matches where organization_id = ${organizationId}`;
      const editions = await tx<{ id: string; name: string; date: string }[]>`
        select id, name, date::text from editions
        where organization_id = ${organizationId} order by date, id`;
      const missing = missingPublications(facts, new Map(matches.map((m) => [m.id, m.matchday])));
      const found = {
        editions: [...editions],
        publishedMatchCount: facts.matches.length,
        draftCount: matches.filter((m) => m.draft).length,
        missing,
      };
      if (missing.length === 0) {
        return { ...found, ratingChanges: [], seasonChanges: { rewards: 0, reviews: 0 } };
      }

      const before = await readProjectionRows(tx, organizationId);
      const ports = postgresRecomputePorts(tx);
      const rules = await ports.organizations.originRules(organizationId);
      const added = missing.map((p) =>
        toPublicationFact({ ...p, published_at: new Date(p.published_at) }),
      );
      const without = toProjectionRows(project(facts, rules));
      const complete = toProjectionRows(
        project({ ...facts, publications: [...facts.publications, ...added] }, rules),
      );
      const expected = { ...found, seasonChanges: seasonChanges(without, complete) };
      if (!write) return { ...expected, ratingChanges: ratingChanges(before, complete) };

      // Sans auteur : la v1 ne disait pas qui avait saisi un résultat (ADR 0045).
      await writeFacts(tx, organizationId, { ...NO_FACTS, publications: missing });
      await recomputeProjections(ports, organizationId);
      const backfill = {
        ...expected,
        ratingChanges: ratingChanges(before, await readProjectionRows(tx, organizationId)),
      };
      if (backfill.ratingChanges.length > 0) throw new Error(formatBackfill(backfill));
      return backfill;
    },
  );
}
