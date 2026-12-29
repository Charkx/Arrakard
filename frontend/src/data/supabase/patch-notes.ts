import type { RatingShift, Role, Tier } from '@arrakis/backend/domain';
import type { PostgrestClient } from '@supabase/postgrest-js';
import type { PublishedPatchNote } from '../../features/patch-notes/patch-notes.ts';
import type { PlayerShift } from '../../shared/rating-shifts/rating-shifts.ts';
import { organizationId, UNKNOWN_VIEW } from './common/api.ts';
import type { PlayerProfileViewRow } from './common/players.ts';

/** Une ligne de la vue `patch_notes_view` (migration 20261225100000_patch_notes.sql). */
interface PatchNoteViewRow {
  readonly patch_note_id: string;
  readonly formula_number: number;
  readonly published_at: string;
  readonly season_id: string | null;
  readonly title: string;
  readonly reason: string;
  readonly change_before: string;
  readonly change_after: string;
}

/** Une ligne de la table `patch_note_shifts`. */
interface PatchNoteShiftRow {
  readonly player_id: string;
  readonly dominant_role: Role;
  readonly rating_before: number | null;
  readonly rating_after: number | null;
  readonly tier_before: Tier | null;
  readonly tier_after: Tier | null;
}

type ShiftPlayerRow = Pick<PlayerProfileViewRow, 'player_id' | 'nickname' | 'team_tag'> & {
  readonly archived: boolean;
};

export async function loadPatchNotes(
  client: PostgrestClient,
  slug: string,
): Promise<readonly PublishedPatchNote[]> {
  const organization = await organizationId(client, slug);
  const notes = await client
    .from('patch_notes_view')
    .select('*')
    .eq('organization_id', organization)
    .order('formula_number', { ascending: false })
    .overrideTypes<PatchNoteViewRow[], { merge: false }>();
  // Le site déployé ne doit pas devancer la base (ticket #38) : sans la vue, aucune note.
  if (notes.error?.code === UNKNOWN_VIEW) return [];
  if (notes.error) throw notes.error;
  if (notes.data.length === 0) return [];

  const [players, shifts] = await Promise.all([
    loadShiftPlayers(client, organization),
    // Une lecture par note de patch : ensemble, elles dépasseraient les 1000 lignes de l'API.
    Promise.all(notes.data.map((note) => loadShifts(client, organization, note.patch_note_id))),
  ]);
  return notes.data.map((note, i) => ({
    patchNoteId: note.patch_note_id,
    formulaNumber: note.formula_number,
    publishedAt: note.published_at,
    title: note.title,
    reason: note.reason,
    changeBefore: note.change_before,
    changeAfter: note.change_after,
    betweenSeasons: note.season_id === null,
    shifts: toPlayerShifts(shifts[i] ?? [], players),
  }));
}

/** L'avant/après avec les pseudos et les équipes ; un joueur masqué n'y est pas. */
export const toPlayerShifts = (
  shifts: readonly RatingShift[],
  players: ReadonlyMap<string, ShiftPlayerRow>,
): PlayerShift[] =>
  shifts.flatMap((shift) => {
    const player = players.get(shift.playerId);
    if (player === undefined) return [];
    return { ...shift, nickname: player.nickname, teamTag: player.team_tag };
  });

/** Le pseudo et l'équipe de chacun ; un joueur archivé est masqué des pages publiques. */
export async function loadShiftPlayers(
  client: PostgrestClient,
  organization: string,
): Promise<ReadonlyMap<string, ShiftPlayerRow>> {
  const rows = await client
    .from('player_profile_view')
    .select('player_id, nickname, archived, team_tag')
    .eq('organization_id', organization)
    .overrideTypes<ShiftPlayerRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return new Map(rows.data.filter((row) => !row.archived).map((row) => [row.player_id, row]));
}

async function loadShifts(
  client: PostgrestClient,
  organization: string,
  patchNoteId: string,
): Promise<RatingShift[]> {
  const rows = await client
    .from('patch_note_shifts')
    .select('*')
    .eq('organization_id', organization)
    .eq('patch_note_id', patchNoteId)
    .overrideTypes<PatchNoteShiftRow[], { merge: false }>();
  if (rows.error) throw rows.error;
  return rows.data.map((row) => ({
    playerId: row.player_id,
    dominantRole: row.dominant_role,
    ratingBefore: row.rating_before,
    ratingAfter: row.rating_after,
    tierBefore: row.tier_before,
    tierAfter: row.tier_after,
  }));
}

export async function loadFormulaNumber(client: PostgrestClient, slug: string): Promise<number> {
  const latest = await client
    .from('patch_notes_view')
    .select('formula_number')
    .eq('organization_id', await organizationId(client, slug))
    .order('formula_number', { ascending: false })
    .limit(1)
    .overrideTypes<{ formula_number: number }[], { merge: false }>();
  if (latest.error && latest.error.code !== UNKNOWN_VIEW) throw latest.error;
  return latest.data?.[0]?.formula_number ?? 0;
}
