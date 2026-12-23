import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { accountStore, type Account, type AccountStore } from './account.ts';
import type { AdminSource } from './admin-source.ts';
import type { AuthSource } from './auth-source.ts';
import type { DataSource } from './data-source.ts';

const DataContext = createContext<DataSource | null>(null);
const AuthContext = createContext<AuthSource | null>(null);
const AccountContext = createContext<AccountStore | null>(null);
const AdminContext = createContext<AdminSource | null>(null);

/** Donne aux pages la source des données, la connexion et les lectures d'admin. */
export function DataProvider({
  source,
  auth,
  admin,
  children,
}: {
  readonly source: DataSource;
  readonly auth: AuthSource;
  readonly admin: AdminSource;
  readonly children: ReactNode;
}) {
  const [account] = useState(() => accountStore(auth));

  // Un visiteur sans session ne charge pas la connexion (ADR 0024).
  useEffect(() => {
    if (auth.hasSavedSession()) account.refresh();
  }, [auth, account]);

  return (
    <DataContext value={source}>
      <AuthContext value={auth}>
        <AccountContext value={account}>
          <AdminContext value={admin}>{children}</AdminContext>
        </AccountContext>
      </AuthContext>
    </DataContext>
  );
}

export function useAdminSource(): AdminSource {
  const admin = use(AdminContext);
  if (!admin) throw new Error('useAdminSource s’utilise sous <DataProvider>.');
  return admin;
}

export function useAuthSource(): AuthSource {
  const auth = use(AuthContext);
  if (!auth) throw new Error('useAuthSource s’utilise sous <DataProvider>.');
  return auth;
}

/** Le compte connecté, que partagent la barre et la page de connexion, et ce qui le change. */
export function useAccount(): Pick<AccountStore, 'refresh' | 'signOut'> & {
  readonly account: Account;
} {
  const store = use(AccountContext);
  if (!store) throw new Error('useAccount s’utilise sous <DataProvider>.');
  const account = useSyncExternalStore(store.subscribe, store.current);
  return { account, refresh: store.refresh, signOut: store.signOut };
}

export function useDataSource(): DataSource {
  const source = use(DataContext);
  if (!source) throw new Error('useDataSource s’utilise sous <DataProvider>.');
  return source;
}

export type Loaded<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'error' }
  | { readonly status: 'ready'; readonly data: T };

/**
 * Charge une donnée, et dit où en est le chargement. Elle se recharge quand
 * `key` change (l'identifiant d'un joueur, par exemple). `load` doit être
 * déclarée hors du composant, pour ne pas relancer le chargement à chaque affichage.
 */
export function useLoaded<T, K>(
  load: (source: DataSource, key: K) => Promise<T>,
  key: K,
): Loaded<T> {
  const source = useDataSource();
  // Le résultat garde la clé qu'il concerne : pour une autre clé, c'est « en cours ».
  const [result, setResult] = useState<{ readonly key: K; readonly loaded: Loaded<T> } | null>(
    null,
  );

  useEffect(() => {
    let current = true;
    load(source, key).then(
      (data) => {
        if (current) setResult({ key, loaded: { status: 'ready', data } });
      },
      () => {
        if (current) setResult({ key, loaded: { status: 'error' } });
      },
    );
    return () => {
      current = false;
    };
  }, [source, load, key]);

  return result !== null && Object.is(result.key, key) ? result.loaded : { status: 'loading' };
}
