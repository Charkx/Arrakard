import type { TeamLogoFiles } from '@arrakis/backend/application';
import type { Sql } from 'postgres';
import { planLogo, type LogoResult, type TeamWithV1Logo } from './logos.ts';

/**
 * Reprend les logos de la v1 (ADR 0079) : chaque image quitte la colonne `logo_url`, où la
 * migration l'a recopiée, pour le stockage. Sans `files`, c'est un essai à blanc.
 *
 * Une équipe après l'autre : l'image est déposée, puis la base mise à jour. Arrêtée en route,
 * la commande se relance : une équipe reprise porte son logo, et la même image a le même nom.
 */
export async function moveLogos(
  sql: Sql,
  slug: string,
  files: Pick<TeamLogoFiles, 'nameFor' | 'put'> | null,
): Promise<LogoResult[]> {
  const [organization] = await sql<{ id: string }[]>`
    select id from organizations where slug = ${slug}`;
  if (!organization) throw new Error(`L’organisation « ${slug} » n’existe pas dans cette base.`);
  const teams = await sql<TeamWithV1Logo[]>`
    select id, tag, name, logo_url, logo_file from teams
    where organization_id = ${organization.id} order by tag`;

  const results: LogoResult[] = [];
  for (const team of teams) {
    const { id, tag, name, logo_url } = team;
    const plan = planLogo(team);
    if (plan.kind === 'refused') {
      results.push({ tag, name, kind: plan.kind, problem: plan.problem });
      continue;
    }
    let { kind } = plan;
    if (plan.kind === 'move' && files !== null) {
      const file = await files.nameFor(id, plan.image, plan.type);
      await files.put(file, plan.image, plan.type);
      const moved = await sql`
        update teams set logo_file = ${file}, logo_url = null
        where id = ${id} and logo_file is null and logo_url = ${logo_url}`;
      // Un admin a pu donner un logo entre-temps : le sien reste.
      if (moved.count === 0) kind = 'kept';
    }
    // Celui de la v1 ne doit pas revenir le jour où l'admin retire le sien.
    if (kind === 'kept' && files !== null) {
      await sql`update teams set logo_url = null where id = ${id} and logo_file is not null`;
    }
    results.push({ tag, name, kind });
  }
  return results;
}
