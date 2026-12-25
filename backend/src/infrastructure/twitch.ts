import {
  CommandRejected,
  type ChannelDirectory,
  type LiveStatusServices,
} from '../application/index.ts';
import { z } from 'zod';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.twitch.tv/helix';

/** Au-delà, jeton compris, Twitch est tenu pour indisponible (ADR 0059). */
const TIMEOUT_MS = 3_000;

/** Un jeton gardé n'est plus utilisé dans sa dernière minute. */
const TOKEN_MARGIN_MS = 60_000;

/** Le plus de chaînes que Twitch accepte dans une demande. */
const MAX_CHANNELS = 100;

/** La longueur maximale d'un titre sur Twitch. Au-delà, on coupe : c'est un tiers qui l'écrit. */
const MAX_TITLE = 140;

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
 * L'accès à l'API de Twitch, avec un jeton d'application obtenu par la clé et gardé en
 * mémoire. Si Twitch refuse le jeton, un autre est demandé, une seule fois. Tout échec est
 * un `twitch_unavailable` dont le message ne cite jamais la clé, le jeton, ni l'erreur
 * d'origine, qui peut les contenir.
 */
function twitchReader(
  { clientId, clientSecret }: TwitchKey,
  fetchFn: typeof fetch,
  now: () => number,
): TwitchReader {
  let kept = { token: '', until: 0 };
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

    const newToken = async () => {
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
      const { access_token: token, expires_in: seconds } = await read(granted, TOKEN);
      kept = { token, until: now() + seconds * 1_000 - TOKEN_MARGIN_MS };
      return token;
    };
    const ask = (token: string) =>
      send(`${API_URL}${path}`, {
        headers: { 'Client-Id': clientId, Authorization: `Bearer ${token}` },
      });

    const answer = await ask(now() < kept.until ? kept.token : await newToken());
    return read(answer.status === 401 ? await ask(await newToken()) : answer, shape);
  };
}

/** Sans durée annoncée, le jeton ne sert qu'une fois. */
const TOKEN = z.object({ access_token: z.string(), expires_in: z.number().default(0) });

async function read<T>(response: Response, shape: z.ZodType<T>): Promise<T> {
  if (!response.ok) throw unavailable(`Twitch a répondu ${String(response.status)}.`);
  const parsed = shape.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) throw unavailable('La réponse de Twitch est illisible.');
  return parsed.data;
}

/** Cherche une chaîne par son nom ; Twitch rend une liste vide s'il ne la connaît pas. */
export function twitchChannels(
  key: TwitchKey,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): ChannelDirectory {
  const readTwitch = twitchReader(key, fetchFn, now);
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

const STREAMS = z.object({
  data: z.array(z.object({ user_login: z.string(), type: z.string(), title: z.string() })),
});

/** Les chaînes en direct, parmi les cent premières qu'on lui donne ; Twitch tait les autres. */
export function twitchStreams(
  key: TwitchKey,
  fetchFn: typeof fetch = fetch,
  now: () => number = Date.now,
): LiveStatusServices['twitch'] {
  const readTwitch = twitchReader(key, fetchFn, now);
  return {
    async liveAmong(logins) {
      // Sans `first`, Twitch ne rend que vingt chaînes.
      const query = new URLSearchParams({ first: String(MAX_CHANNELS) });
      for (const login of logins.slice(0, MAX_CHANNELS)) query.append('user_login', login);
      const { data } = await readTwitch(`/streams?${query.toString()}`, STREAMS);
      return (
        data
          // Un type vide dit une erreur de diffusion.
          .filter(({ type }) => type === 'live')
          .map(({ user_login: channel, title }) => ({
            channel: channel.toLowerCase(),
            title: Array.from(title.trim()).slice(0, MAX_TITLE).join(''),
          }))
      );
    },
  };
}
