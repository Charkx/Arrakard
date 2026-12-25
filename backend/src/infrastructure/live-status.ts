import type { LiveStatus } from '../application/index.ts';
import { liveStatusRequest } from '../contracts/index.ts';
import { CORS, json } from './http.ts';

/**
 * Le point d'entrée HTTP de « qui est en direct ? » (ADR 0059), sans connexion :
 * `GET ?organization=<nom court>`. Aucun corps n'est lu, et un échec ne dit pas pourquoi :
 * la raison va au journal de la fonction.
 */
export function liveStatusHandler(
  ask: (organizationSlug: string) => Promise<LiveStatus>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'GET') return json(405, { error: 'method_not_allowed' });

    const parsed = liveStatusRequest.safeParse({
      organization: new URL(request.url).searchParams.get('organization'),
    });
    if (!parsed.success) return json(400, { error: 'invalid_input' });

    const live = await ask(parsed.data.organization);
    return live === 'unknown' ? json(503, { error: 'twitch_unavailable' }) : json(200, { live });
  };
}

/** Au-delà, la base ne répondra pas ; Twitch a ses trois secondes à part. */
const DATABASE_MS = 1_500;

/** Échoue si la base ne répond pas à temps : sinon, une seule lecture perdue bloquerait la suite. */
export async function withinDatabaseLimit<T>(reading: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Les chaînes suivies : la base ne répond pas.'));
    }, DATABASE_MS);
  });
  try {
    return await Promise.race([reading, limit]);
  } finally {
    clearTimeout(timer);
  }
}
