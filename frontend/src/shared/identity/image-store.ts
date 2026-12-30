import { use, useState, useSyncExternalStore, type Context } from 'react';

/** Ce qu'on sait des images du stockage : photos des joueurs (ADR 0075), logos des équipes (ADR 0079). */
export interface StoredImages {
  /** `unavailable` : la base en ligne ne les connaît pas encore. */
  readonly status: 'loading' | 'ready' | 'unavailable' | 'error';
  /** L'adresse de chaque image, par joueur ou par équipe. */
  readonly urls: ReadonlyMap<string, string>;
}

export interface ImageStore {
  readonly current: () => StoredImages;
  /** Prévient à chaque changement ; rend de quoi s'arrêter. Le premier abonné lance la lecture. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Relit les images. Un échec garde celles qu'on connaît. */
  readonly reload: () => Promise<void>;
  /** Relit les images si elles l'ont déjà été : la connexion vient peut-être d'en changer une. */
  readonly refresh: () => void;
  /** Oublie une image, sans relire : elle vient d'être retirée. */
  readonly forget: (id: string) => void;
}

/**
 * Toutes les images d'une sorte, lues une seule fois pour toute la page, à la première affichée :
 * quelques lignes pour 260 joueurs. `load` rend null si la base ne les connaît pas.
 */
export function imageStore(load: () => Promise<ReadonlyMap<string, string> | null>): ImageStore {
  let state: StoredImages = { status: 'loading', urls: new Map() };
  let started = false;
  /** La dernière lecture partie, ou le dernier retrait : une réponse plus ancienne ne compte pas. */
  let latest = 0;
  const listeners = new Set<() => void>();

  const change = (next: StoredImages) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const reload = async () => {
    started = true;
    latest += 1;
    const mine = latest;
    if (state.status === 'error') change({ ...state, status: 'loading' });
    try {
      const urls = await load();
      if (mine !== latest) return;
      change(
        urls === null ? { status: 'unavailable', urls: new Map() } : { status: 'ready', urls },
      );
    } catch {
      if (mine === latest && state.status === 'loading') change({ ...state, status: 'error' });
    }
  };

  return {
    current: () => state,
    subscribe(listener) {
      listeners.add(listener);
      if (!started) void reload();
      return () => {
        listeners.delete(listener);
      };
    },
    reload,
    refresh() {
      if (started) void reload();
    },
    forget(id) {
      latest += 1;
      change({ ...state, urls: new Map([...state.urls].filter(([key]) => key !== id)) });
    },
  };
}

export function useImages(
  context: Context<ImageStore>,
): StoredImages & Pick<ImageStore, 'reload' | 'forget'> {
  const { subscribe, current, reload, forget } = use(context);
  return { ...useSyncExternalStore(subscribe, current), reload, forget };
}

/** L'image à montrer, et de quoi dire qu'elle n'a pas chargé. Null : pas d'image, ou une image cassée. */
export function useShownImage(context: Context<ImageStore>, id: string | null) {
  const { urls } = useImages(context);
  const image = id === null ? null : (urls.get(id) ?? null);
  /** L'adresse qui n'a pas chargé : une autre image aura sa chance. */
  const [broken, setBroken] = useState<string | null>(null);
  return {
    image: image === broken ? null : image,
    onImageError: () => {
      setBroken(image);
    },
  };
}
