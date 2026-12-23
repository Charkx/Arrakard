import { SignInFailed, type AuthSource, type MyCard, type SignedInUser } from './auth-source.ts';

/** Le compte connecté, tel que la barre et la page de connexion le montrent. */
export type Account =
  /** Pas encore lu. Avec une session enregistrée, quelqu'un est sans doute connecté. */
  | { readonly status: 'unknown'; readonly savedSession: boolean }
  | { readonly status: 'signedOut' }
  /** La lecture a échoué ; `returnFailed` : c'est la connexion chez Discord qui n'a pas abouti. */
  | { readonly status: 'error'; readonly savedSession: boolean; readonly returnFailed: boolean }
  | {
      readonly status: 'signedIn';
      readonly user: SignedInUser;
      /** Sa carte ; null si aucune n'est liée ; « unavailable » si on n'a pas pu le savoir. */
      readonly card: MyCard | null | 'loading' | 'unavailable';
    };

export interface AccountStore {
  readonly current: () => Account;
  /** Prévient à chaque changement ; rend de quoi s'arrêter. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Relit le compte. Une seule lecture à la fois : deux demandes partagent la même réponse. */
  readonly refresh: () => void;
  readonly signOut: () => Promise<void>;
}

/**
 * L'état du compte, partagé par toute la page : la barre et la page de connexion
 * lisent la même réponse. C'est nécessaire, car `currentUser()` n'annonce l'échec
 * d'un retour de Discord qu'une fois : lue à part, la barre le garderait pour elle.
 */
export function accountStore(auth: AuthSource): AccountStore {
  let account: Account = { status: 'unknown', savedSession: auth.hasSavedSession() };
  let reading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const change = (next: Account) => {
    account = next;
    for (const listener of listeners) listener();
  };

  async function read(isCurrent: () => boolean): Promise<void> {
    try {
      const user = await auth.currentUser();
      if (!isCurrent()) return;
      if (user === null) {
        change({ status: 'signedOut' });
        return;
      }
      // Déjà connecté : la carte connue reste affichée le temps de la relire.
      const card = account.status === 'signedIn' ? account.card : 'loading';
      change({ status: 'signedIn', user, card });
    } catch (error) {
      if (!isCurrent()) return;
      const returnFailed = error instanceof SignInFailed;
      change({ status: 'error', savedSession: auth.hasSavedSession(), returnFailed });
      return;
    }
    const card = await auth.myCard().catch(() => 'unavailable' as const);
    if (isCurrent() && account.status === 'signedIn') change({ ...account, card });
  }

  return {
    current: () => account,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh() {
      if (reading !== null) return;
      if (account.status !== 'signedIn') {
        change({ status: 'unknown', savedSession: auth.hasSavedSession() });
      }
      const mine: Promise<void> = read(() => reading === mine).finally(() => {
        if (reading === mine) reading = null;
      });
      reading = mine;
    },
    async signOut() {
      await auth.signOut();
      // Une lecture encore en route parlerait d'une session fermée : on l'oublie.
      reading = null;
      change({ status: 'signedOut' });
    },
  };
}
