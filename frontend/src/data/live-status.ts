import type { LiveStream } from '@arrakis/backend/domain';
import type { SupabaseConfig } from './supabase-config.ts';

/** Trois secondes pour Twitch (ADR 0059), et le trajet jusqu'à la fonction. */
const TIMEOUT_MS = 5_000;

/**
 * Les chaînes suivies en direct, dans l'ordre, d'après l'Edge Function `live-status`. Échoue si
 * on n'a pas pu le savoir, par exemple avant la mise en ligne de la fonction.
 */
export async function loadLiveStatus({
  api,
  organizationSlug,
}: SupabaseConfig): Promise<readonly LiveStream[]> {
  const query = new URLSearchParams({ organization: organizationSlug });
  // Sans en-tête : le navigateur n'envoie pas d'abord une demande de permission (CORS),
  // qui compterait comme un second appel.
  const response = await fetch(`${api}/functions/v1/live-status?${query.toString()}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`live-status : ${String(response.status)}.`);
  const body = (await response.json()) as { live?: unknown } | null;
  if (!Array.isArray(body?.live) || !body.live.every(isStream)) {
    throw new Error('live-status : réponse illisible.');
  }
  return body.live;
}

const isStream = (stream: Partial<LiveStream> | null): stream is LiveStream =>
  typeof stream?.channel === 'string' && typeof stream.title === 'string';
