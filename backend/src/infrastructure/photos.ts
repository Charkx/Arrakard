import type { PhotoFiles, PhotoSource } from '../application/index.ts';
import { imageTypeOf } from '../domain/index.ts';
import { bucket, type StorageAccess } from './storage.ts';

const DISCORD_CDN = 'https://cdn.discordapp.com';

/** Le côté de l'image demandée, une taille que Discord propose : nette sur la plus grande photo du site. */
const SIZE = 256;

/** Très au-dessus du poids d'une image de cette taille : plus lourd, ce n'est pas une photo de profil. */
const MAX_BYTES = 512 * 1024;

/** Au-delà, on abandonne : la connexion attend. */
const TIMEOUT_MS = 3_000;

/** L'espace de stockage des photos, créé par la migration `20261229100000_player_photos.sql`. */
const BUCKET = 'player-photos';

/**
 * Le temps pendant lequel un navigateur ou le réseau de Supabase garde une image : c'est aussi
 * le temps que peut survivre une photo retirée (ADR 0075).
 */
const CACHE_SECONDS = 3_600;

/**
 * Les photos de profil, prises sur le site d'images de Discord et nulle part ailleurs : on refait
 * l'adresse nous-mêmes et on refuse tout renvoi. Elle contient le compte Discord : aucune
 * erreur ne la cite, ni n'attache celle d'origine.
 */
export function discordPhotos(fetchFn: typeof fetch = fetch): PhotoSource {
  return {
    async download({ discordUserId, avatarHash }) {
      const path = `avatars/${encodeURIComponent(discordUserId)}/${encodeURIComponent(avatarHash)}`;
      let image: Uint8Array<ArrayBuffer> | undefined;
      try {
        const response = await fetchFn(`${DISCORD_CDN}/${path}.webp?size=${String(SIZE)}`, {
          redirect: 'error',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.ok) image = await readAtMost(response, MAX_BYTES);
      } catch {
        throw new Error('Photo Discord : pas de réponse à temps.');
      }
      if (image === undefined) throw new Error('Photo Discord : refusée, ou trop lourde.');
      if (imageTypeOf(image) !== 'webp')
        throw new Error('Photo Discord : ce n’est pas une image WebP.');
      return image;
    },
  };
}

/** Lit la réponse sans dépasser cette taille ; `undefined` si elle est plus longue. */
async function readAtMost(
  response: Response,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const reader = response.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader?.read();
    if (!part || part.done) break;
    size += part.value.length;
    if (size > max) {
      await reader?.cancel();
      return undefined;
    }
    parts.push(part.value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

/** Les images dans Supabase Storage : seul le serveur y écrit. */
export function storedPhotos(access: StorageAccess, fetchFn: typeof fetch = fetch): PhotoFiles {
  const photos = bucket(access, { name: BUCKET, cacheSeconds: CACHE_SECONDS }, fetchFn);
  return {
    newName: () => `${crypto.randomUUID()}.webp`,
    put: (file, image) => photos.put(file, 'image/webp', image),
    remove: (files) => photos.remove(files),
  };
}
