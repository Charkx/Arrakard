import type { LiveStream } from '@arrakis/backend/domain';
import type { SupabaseConfig } from './supabase-config.ts';

/** Trois secondes pour Twitch (ADR 0059), et le trajet jusqu'à la fonction. */
const TIMEOUT_MS = 5_000;

/**
 * La chaîne suivie en direct, d'après l'Edge Function `live-status` ; null si personne ne
 * diffuse. Échoue si on n'a pas pu le savoir, par exemple avant la mise en ligne de la fonction.
 */
export async function loadLiveStatus({
  api,
  organizationSlug,
}: SupabaseConfig): Promise<LiveStream | null> {
  const query = new URLSearchParams({ organization: organizationSlug });
  // Sans en-tête : le navigateur n'envoie pas d'abord une demande de permission (CORS),
  // qui compterait comme un second appel.
  const response = await fetch(`${api}/functions/v1/live-status?${query.toString()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`live-status : ${String(response.status)}.`);
  const body = (await response.json()) as { live?: Partial<LiveStream> | null } | null;
  if (body?.live === null) return null;
  const { channel, title } = body?.live ?? {};
  if (typeof channel !== 'string' || typeof title !== 'string') {
    throw new Error('live-status : réponse illisible.');
  }
  return { channel, title };
}
