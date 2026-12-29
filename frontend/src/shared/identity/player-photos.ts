import { createContext, use, useState, useSyncExternalStore } from 'react';

/** Ce qu'on sait des photos des joueurs (ADR 0075). */
export interface PlayerPhotos {
  /** `unavailable` : la base en ligne n'a pas encore les photos. Sans photo, on a ses initiales. */
  readonly status: 'loading' | 'ready' | 'unavailable' | 'error';
  /** L'adresse de chaque photo, par joueur. */
  readonly urls: ReadonlyMap<string, string>;
}

export interface PhotoStore {
  readonly current: () => PlayerPhotos;
  /** Prévient à chaque changement ; rend de quoi s'arrêter. Le premier abonné lance la lecture. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Relit les photos. Un échec garde celles qu'on connaît. */
  readonly reload: () => Promise<void>;
  /** Relit les photos si elles l'ont déjà été : la connexion vient peut-être d'en changer une. */
  readonly refresh: () => void;
  /** Oublie la photo de ce joueur, sans relire : il vient de la retirer. */
  readonly forget: (playerId: string) => void;
}

/**
 * Les photos de tous les joueurs, lues une seule fois pour toute la page, au premier avatar
 * affiché : quelques lignes pour 260 joueurs. `load` rend null si la base ne les connaît pas.
 */
export function photoStore(load: () => Promise<ReadonlyMap<string, string> | null>): PhotoStore {
  let state: PlayerPhotos = { status: 'loading', urls: new Map() };
  let started = false;
  /** La dernière lecture partie, ou le dernier retrait : une réponse plus ancienne ne compte pas. */
  let latest = 0;
  const listeners = new Set<() => void>();

  const change = (next: PlayerPhotos) => {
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
    forget(playerId) {
      latest += 1;
      change({ ...state, urls: new Map([...state.urls].filter(([id]) => id !== playerId)) });
    },
  };
}

/** Sans source de photos, chacun a ses initiales. */
export const PhotosContext = createContext<PhotoStore>(photoStore(() => Promise.resolve(null)));

export function usePlayerPhotos(): PlayerPhotos & Pick<PhotoStore, 'reload' | 'forget'> {
  const { subscribe, current, reload, forget } = use(PhotosContext);
  return { ...useSyncExternalStore(subscribe, current), reload, forget };
}

/** L'adresse de la photo d'un joueur ; null s'il n'en a pas, ou s'il n'a pas de carte. */
export function usePlayerPhoto(playerId: string | null): string | null {
  const { urls } = usePlayerPhotos();
  return playerId === null ? null : (urls.get(playerId) ?? null);
}

/** La photo à montrer, et de quoi dire qu'elle n'a pas chargé : null laisse place aux initiales. */
export function useShownPhoto(playerId: string | null) {
  const photo = usePlayerPhoto(playerId);
  /** L'adresse qui n'a pas chargé : une autre photo aura sa chance. */
  const [broken, setBroken] = useState<string | null>(null);
  return {
    photo: photo === broken ? null : photo,
    onPhotoError: () => {
      setBroken(photo);
    },
  };
}
