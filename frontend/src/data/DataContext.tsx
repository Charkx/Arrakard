import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { imageStore } from '../shared/identity/image-store.ts';
import { PhotosContext } from '../shared/identity/player-photos.ts';
import { LogosContext } from '../shared/identity/team-logos.ts';
import { accountStore, type AccountState, type AccountStore } from './account.ts';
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
  const [photos] = useState(() => imageStore(() => source.loadPlayerPhotos()));
  const [logos] = useState(() => imageStore(() => source.loadTeamLogos()));

  // La connexion recopie la photo du joueur (ADR 0075) : lues avant sa fin, elles sont à relire.
  useEffect(() => {
    let wasSignedIn = false;
    return account.subscribe(() => {
      const isSignedIn = account.current().account.status === 'signedIn';
      if (isSignedIn && !wasSignedIn) photos.refresh();
      wasSignedIn = isSignedIn;
    });
  }, [account, photos]);

  // Un visiteur sans session ne charge pas la connexion (ADR 0024).
  useEffect(() => {
    if (auth.hasSavedSession()) account.refresh();
  }, [auth, account]);

  return (
    <DataContext value={source}>
      <AuthContext value={auth}>
        <AccountContext value={account}>
          <AdminContext value={admin}>
            <PhotosContext value={photos}>
              <LogosContext value={logos}>{children}</LogosContext>
            </PhotosContext>
          </AdminContext>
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
export function useAccount(): AccountState & Pick<AccountStore, 'refresh' | 'signOut'> {
  const store = use(AccountContext);
  if (!store) throw new Error('useAccount s’utilise sous <DataProvider>.');
  const state = useSyncExternalStore(store.subscribe, store.current);
  return { ...state, refresh: store.refresh, signOut: store.signOut };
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

/** Une lecture que la page peut relancer après un échec. */
export type Reading<T> = Loaded<T> & { readonly retry: () => void };

/**
 * Charge une donnée, et dit où en est le chargement. Elle se recharge quand
 * `key` change (l'identifiant d'un joueur, par exemple). `load` doit être
 * déclarée hors du composant, pour ne pas relancer le chargement à chaque affichage.
 */
export function useLoaded<T, K>(
  load: (source: DataSource, key: K) => Promise<T>,
  key: K,
): Reading<T> {
  const source = useDataSource();
  // Le résultat garde la clé qu'il concerne : pour une autre clé, c'est « en cours ».
  const [result, setResult] = useState<{ readonly key: K; readonly loaded: Loaded<T> } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);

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
  }, [source, load, key, attempt]);

  const loaded: Loaded<T> =
    result !== null && Object.is(result.key, key) ? result.loaded : { status: 'loading' };
  return {
    ...loaded,
    retry: () => {
      // De nouveau « en cours », et une seule relecture, même pour un double clic.
      setResult(null);
      setAttempt((n) => n + 1);
    },
  };
}
