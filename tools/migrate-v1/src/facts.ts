import { toFacts } from '@arrakis/backend/application';
import type { Facts } from '@arrakis/backend/domain';
import type { V2Rows } from './v2.ts';

/** Les lignes d'un plan vues comme faits du domaine, comme si on les relisait de la base. */
export function planFacts(rows: V2Rows): Facts {
  return toFacts({
    ...rows,
    // La v1 ne disait pas à quelle heure une saison s'est close (ADR 0060).
    seasons: rows.seasons.map((s) => ({ ...s, closed_at: null, reward_rules: null })),
    // La v1 n'avait ni barème par édition ni MVP de match.
    editions: rows.editions.map((e) => ({ ...e, scoring: null })),
    matches: rows.matches.map((m) => ({ ...m, mvp_player_id: null })),
    teams: rows.teams.map((t) => ({
      ...t,
      archived_at: t.archived_at === null ? null : new Date(t.archived_at),
      // La v1 ne gardait pas l'ancien nom d'une équipe.
      former_tags: [],
      former_names: [],
    })),
    publications: rows.publications.map((p) => ({
      ...p,
      published_at: new Date(p.published_at),
    })),
  });
}
