import { toFacts } from '@arrakis/backend/application';
import type { Facts } from '@arrakis/backend/domain';
import type { V2Rows } from './v2.ts';

/** Les lignes d'un plan vues comme faits du domaine, comme si on les relisait de la base. */
export function planFacts(rows: V2Rows): Facts {
  return toFacts({
    ...rows,
    publications: rows.publications.map((p) => ({
      ...p,
      published_at: new Date(p.published_at),
    })),
  });
}
