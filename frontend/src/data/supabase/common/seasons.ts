import type { SeasonRewardRules } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';

/** La saison active, cherchée par le slug de l'organisation ; null s'il n'y en a pas. */
export async function findActiveSeason(client: PostgrestClient, slug: string) {
  const season = await client
    .from('seasons')
    .select('id, name, planned_end_date, organizations!inner(slug)')
    .eq('organizations.slug', slug)
    .eq('status', 'open')
    .maybeSingle<{ id: string; name: string; planned_end_date: string | null }>();
  if (season.error) throw season.error;
  return season.data;
}

export interface SeasonRow {
  readonly id: string;
  readonly name: string;
  readonly year: number;
  readonly status: 'open' | 'closed';
  readonly start_date?: string | null;
  /** Peut manquer à la base en ligne. */
  readonly planned_end_date?: string | null;
  /** Peut manquer à la base en ligne : la règle n'y est alors pas appliquée. */
  readonly reward_rules?: SeasonRewardRules | null;
}

/**
 * La saison en cours d'abord, puis de la plus récente à la plus ancienne : par année, par
 * date de début (facultative), et par nom (« Saison 10 » après « Saison 9 »).
 */
const compareLatestSeasonFirst = (a: SeasonRow, b: SeasonRow): number =>
  Number(b.status === 'open') - Number(a.status === 'open') ||
  b.year - a.year ||
  (b.start_date ?? '').localeCompare(a.start_date ?? '') ||
  b.name.localeCompare(a.name, 'fr', { numeric: true });

/** Toutes les saisons, la saison en cours d'abord, puis de la plus récente à la plus ancienne. */
export async function loadSeasons(
  client: PostgrestClient,
  organization: string,
): Promise<readonly SeasonRow[]> {
  const rows = await client
    .from('seasons')
    .select('*')
    .eq('organization_id', organization)
    .overrideTypes<SeasonRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.toSorted(compareLatestSeasonFirst);
}
