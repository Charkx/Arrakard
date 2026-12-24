import { SignInFailed, type AuthSource, type MyCard, type SignedInUser } from './auth-source.ts';

/** Le compte connecté, tel que la barre et la page de connexion le montrent. */
export type Account =
  /** Pas encore lu. Avec une session enregistrée, quelqu'un est sans doute connecté. */
  | { readonly status: 'unknown'; readonly savedSession: boolean }
  | { readonly status: 'signedOut' }
  /** La lecture a échoué : on ne sait pas qui est connecté. */
  | { readonly status: 'error'; readonly savedSession: boolean }
  | {
      readonly status: 'signedIn';
      readonly user: SignedInUser;
      readonly card: AccountCard;
    };

/** Ce qu'on sait de la carte du compte. */
export type AccountCard =
  | { readonly status: 'loading' }
  /** On n'a pas pu le savoir : ce n'est pas « aucune carte ». */
  | { readonly status: 'unavailable' }
  /** Aucun admin n'a lié de carte à ce compte. */
  | { readonly status: 'none' }
  | { readonly status: 'linked'; readonly card: MyCard };

export interface AccountState {
  readonly account: Account;
  /**
   * La connexion chez Discord vient d'échouer. À part du compte : une session
   * ouverte avant peut valoir encore.
   */
  readonly returnFailed: boolean;
}

export interface AccountStore {
  readonly current: () => AccountState;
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
  let state: AccountState = {
    account: { status: 'unknown', savedSession: auth.hasSavedSession() },
    returnFailed: false,
  };
  let reading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const change = (changes: Partial<AccountState>) => {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  };

  /** L'utilisateur connecté. Un retour de Discord raté est noté, puis l'état réel est lu. */
  async function readUser(isCurrent: () => boolean): Promise<SignedInUser | null> {
    try {
      return await auth.currentUser();
    } catch (error) {
      if (!(error instanceof SignInFailed)) throw error;
      if (isCurrent()) change({ returnFailed: true });
      return auth.currentUser();
    }
  }

  /** La carte à montrer en attendant de la relire : celle qu'on connaît, si le compte est le même. */
  function knownCard(user: SignedInUser): AccountCard {
    const { account } = state;
    return account.status === 'signedIn' && account.user.accountId === user.accountId
      ? account.card
      : { status: 'loading' };
  }

  async function readCard(): Promise<AccountCard> {
    try {
      const card = await auth.myCard();
      return card === null ? { status: 'none' } : { status: 'linked', card };
    } catch {
      return { status: 'unavailable' };
    }
  }

  async function read(isCurrent: () => boolean): Promise<void> {
    let user: SignedInUser | null;
    try {
      user = await readUser(isCurrent);
    } catch {
      if (isCurrent()) {
        change({ account: { status: 'error', savedSession: auth.hasSavedSession() } });
      }
      return;
    }
    if (!isCurrent()) return;
    if (user === null) {
      change({ account: { status: 'signedOut' } });
      return;
    }
    change({ account: { status: 'signedIn', user, card: knownCard(user) } });
    const card = await readCard();
    if (isCurrent()) change({ account: { status: 'signedIn', user, card } });
  }

  return {
    current: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh() {
      // Un échec déjà dit ne se redit pas à la visite suivante.
      if (state.returnFailed) change({ returnFailed: false });
      if (reading !== null) return;
      if (state.account.status !== 'signedIn') {
        change({ account: { status: 'unknown', savedSession: auth.hasSavedSession() } });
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
      change({ account: { status: 'signedOut' }, returnFailed: false });
    },
  };
}
