import { CommandRejected, type ChannelDirectory } from '../application/index.ts';
import { z } from 'zod';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.twitch.tv/helix';

/** Au-delà, jeton compris, Twitch est tenu pour indisponible (ADR 0059). */
const TIMEOUT_MS = 3_000;

/** Ce que Twitch répond à une clé fausse. */
const KEY_REFUSED = [400, 401, 403];

/** La clé de l'application Twitch, deux secrets des Edge Functions ; `undefined` s'ils manquent. */
export interface TwitchKey {
  readonly clientId: string | undefined;
  readonly clientSecret: string | undefined;
}

/** Lit l'API de Twitch : `path` avec ses paramètres, et la forme attendue de la réponse. */
type TwitchReader = <T>(path: string, shape: z.ZodType<T>) => Promise<T>;

const unavailable = (message: string) => new CommandRejected('twitch_unavailable', message);

/**
 * L'accès à l'API de Twitch, avec un jeton d'application obtenu par la clé. Tout échec est
 * un `twitch_unavailable` dont le message ne cite jamais la clé, le jeton, ni l'erreur
 * d'origine, qui peut les contenir.
 */
function twitchReader({ clientId, clientSecret }: TwitchKey, fetchFn: typeof fetch): TwitchReader {
  return async (path, shape) => {
    if (!clientId || !clientSecret) {
      throw unavailable('La clé Twitch n’est pas installée sur le serveur.');
    }
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    const send = async (url: string, init: RequestInit) => {
      try {
        return await fetchFn(url, { ...init, signal });
      } catch {
        throw unavailable('Twitch ne répond pas.');
      }
    };

    const granted = await send(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
      }),
    });
    if (KEY_REFUSED.includes(granted.status)) {
      throw unavailable('Twitch refuse la clé installée sur le serveur.');
    }
    const { access_token: token } = await read(granted, z.object({ access_token: z.string() }));
    const answer = await send(`${API_URL}${path}`, {
      headers: { 'Client-Id': clientId, Authorization: `Bearer ${token}` },
    });
    return read(answer, shape);
  };
}

async function read<T>(response: Response, shape: z.ZodType<T>): Promise<T> {
  if (!response.ok) throw unavailable(`Twitch a répondu ${String(response.status)}.`);
  const parsed = shape.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) throw unavailable('La réponse de Twitch est illisible.');
  return parsed.data;
}

/** Cherche une chaîne par son nom ; Twitch rend une liste vide s'il ne la connaît pas. */
export function twitchChannels(key: TwitchKey, fetchFn: typeof fetch = fetch): ChannelDirectory {
  const readTwitch = twitchReader(key, fetchFn);
  return {
    async exists(login) {
      const { data } = await readTwitch(
        `/users?login=${encodeURIComponent(login)}`,
        z.object({ data: z.array(z.unknown()) }),
      );
      return data.length > 0;
    },
  };
}
