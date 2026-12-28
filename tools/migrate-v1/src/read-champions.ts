import type { Sql } from 'postgres';
import type { PlayedChampion } from './champions.ts';

/**
 * Les champions joués dans une organisation, brouillons compris, dans l'ordre des éditions et des
 * matchs. La transaction est en lecture seule : Postgres y refuse toute écriture.
 */
export async function readPlayedChampions(sql: Sql, slug: string): Promise<PlayedChampion[]> {
  return sql.begin('read only', async (tx) => {
    const [organization] = await tx<{ id: string }[]>`
      select id from organizations where slug = ${slug}`;
    if (!organization) throw new Error(`L’organisation « ${slug} » n’existe pas dans cette base.`);
    const rows = await tx<PlayedChampion[]>`
      select p.champion, e.name as edition, m.match_number as "matchNumber", p.role, p.side
      from performances p
      join matches m on m.id = p.match_id
      join editions e on e.id = m.edition_id
      where p.organization_id = ${organization.id}
      order by e.date, e.name, m.match_number, p.line, p.side`;
    return [...rows];
  });
}
