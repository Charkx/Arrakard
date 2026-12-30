import type { TeamLogoFiles } from '../application/index.ts';
import { bucket, type StorageAccess } from './storage.ts';

/** L'espace de stockage des logos, créé par la migration `20261230100000_team_logos.sql`. */
const BUCKET = 'team-logos';

/** Un an : un autre logo a un autre nom, donc une image gardée n'est jamais périmée. */
const CACHE_SECONDS = 31_536_000;

/** Les logos dans Supabase Storage : seul le serveur y écrit (ADR 0079). */
export function storedTeamLogos(
  access: StorageAccess,
  fetchFn: typeof fetch = fetch,
): TeamLogoFiles {
  const logos = bucket(access, { name: BUCKET, cacheSeconds: CACHE_SECONDS }, fetchFn);
  return {
    async nameFor(teamId, image, type) {
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', image));
      const print = Array.from(digest.subarray(0, 16), (byte) =>
        byte.toString(16).padStart(2, '0'),
      );
      return `${teamId}/${print.join('')}.${type}`;
    },
    put: (file, image, type) => logos.put(file, `image/${type}`, image),
    remove: (files) => logos.remove(files),
  };
}
