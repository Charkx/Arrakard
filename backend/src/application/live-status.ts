import { liveInOrder, type LiveStream } from '../domain/index.ts';
import type { Clock } from './command.ts';

/** Les chaînes suivies en direct, dans l'ordre ; `unknown` si on n'a pas pu le savoir. */
export type LiveStatus = readonly LiveStream[] | 'unknown';

export interface LiveStatusServices {
  /**
   * Les chaînes suivies d'une organisation, dans l'ordre ; aucune si elle est inconnue. Répond
   * ou échoue toujours : toutes les demandes simultanées l'attendent.
   */
  readonly followedBy: (organizationSlug: string) => Promise<readonly string[]>;
  readonly twitch: {
    /** Celles de ces chaînes qui sont en direct, sans ordre. */
    liveAmong(logins: readonly string[]): Promise<readonly LiveStream[]>;
  };
  readonly clock: Clock;
  readonly reportError: (context: string, error: unknown) => void;
}

/** Le temps pendant lequel une réponse de Twitch ressert (ADR 0059) ; un échec, moins longtemps. */
const ANSWER_MS = 60_000;
const FAILURE_MS = 30_000;

interface Answer {
  readonly status: LiveStatus;
  readonly keptForMs: number;
}

/**
 * « Qui est en direct ? » (cas d'usage S4). La réponse ressert à tous les visiteurs, et des
 * demandes simultanées n'en font qu'une. Seule une réponse de Twitch est gardée : la mémoire
 * ne contient donc que de vraies organisations, quoi que les visiteurs demandent.
 */
export function liveStatus(
  services: LiveStatusServices,
): (organizationSlug: string) => Promise<LiveStatus> {
  const { clock } = services;
  const kept = new Map<string, { readonly answer: Promise<Answer>; until: number }>();

  return async (slug) => {
    let entry = kept.get(slug);
    if (entry === undefined || clock.now().getTime() >= entry.until) {
      // Sans fin tant que la réponse n'est pas là : les autres demandes l'attendent.
      entry = { answer: askTwitch(services, slug), until: Infinity };
      kept.set(slug, entry);
      const { keptForMs } = await entry.answer;
      if (keptForMs === 0) kept.delete(slug);
      else entry.until = clock.now().getTime() + keptForMs;
    }
    return (await entry.answer).status;
  };
}

/** N'échoue jamais : un échec est signalé, et devient « inconnu ». */
async function askTwitch(
  { followedBy, twitch, reportError }: LiveStatusServices,
  slug: string,
): Promise<Answer> {
  let followed: readonly string[] = [];
  try {
    followed = await followedBy(slug);
    if (followed.length === 0) return { status: [], keptForMs: 0 };
    return {
      status: liveInOrder(followed, await twitch.liveAmong(followed)),
      keptForMs: ANSWER_MS,
    };
  } catch (error) {
    reportError('liveStatus', error);
    return { status: 'unknown', keptForMs: followed.length === 0 ? 0 : FAILURE_MS };
  }
}
