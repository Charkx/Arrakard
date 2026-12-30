import type { PostgrestClient } from '@supabase/postgrest-js';
import type {
  QuickSearchData,
  SearchableEdition,
  SearchablePlayer,
  SearchableTeam,
} from '../../features/search/search.ts';
import { organizationId } from './common/api.ts';
import { loadByLastSeason } from './common/last-season.ts';
import type { LeaderboardViewRow } from './common/leaderboard.ts';

type PlayerRow = Pick<
  LeaderboardViewRow,
  'player_id' | 'nickname' | 'dominant_role' | 'rating' | 'tier'
> & { readonly aliases: readonly string[] };

/** Tous les noms que trouve la recherche rapide (ADR 0084). */
export async function loadQuickSearch(
  client: PostgrestClient,
  slug: string,
): Promise<QuickSearchData> {
  const organization = await organizationId(client, slug);
  const [players, teams, editions] = await Promise.all([
    loadPlayers(client, organization),
    loadTeams(client, organization),
    loadEditions(client, organization),
  ]);
  return { players, teams, editions };
}

/** Les joueurs, avec la note de leur dernière saison. */
async function loadPlayers(
  client: PostgrestClient,
  organization: string,
): Promise<readonly SearchablePlayer[]> {
  const seasons = await loadByLastSeason(
    client,
    organization,
    ['player_id', 'nickname', 'aliases', 'dominant_role', 'rating', 'tier'],
    toPlayer,
  );
  return seasons.flatMap(({ name, players }) =>
    players.map((player) => ({ ...player, seasonName: name })),
  );
}

const toPlayer = (row: PlayerRow): Omit<SearchablePlayer, 'seasonName'> => ({
  playerId: row.player_id,
  nickname: row.nickname,
  aliases: row.aliases,
  role: row.dominant_role,
  rating: row.rating,
  tier: row.tier,
});

interface SearchedTeamRow {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly former_tags: readonly string[];
  readonly former_names: readonly string[];
}

/** Les équipes permanentes, archivées comprises : leur page existe toujours. */
async function loadTeams(
  client: PostgrestClient,
  organization: string,
): Promise<readonly SearchableTeam[]> {
  const rows = await client
    .from('teams')
    .select('id, tag, name, color, former_tags, former_names')
    .eq('organization_id', organization)
    .overrideTypes<SearchedTeamRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map(({ id, tag, name, color, ...former }) => ({
    teamId: id,
    tag,
    name,
    color,
    formerNames: [...former.former_tags, ...former.former_names],
  }));
}

/** Les éditions, sans les archivées : `editions_view` les écarte. */
async function loadEditions(
  client: PostgrestClient,
  organization: string,
): Promise<readonly SearchableEdition[]> {
  const rows = await client
    .from('editions_view')
    .select('edition_id, name, date')
    .eq('organization_id', organization)
    .overrideTypes<{ edition_id: string; name: string; date: string }[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map(({ edition_id: editionId, ...edition }) => ({ editionId, ...edition }));
}
