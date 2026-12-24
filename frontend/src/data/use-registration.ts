import type { DesiredRole } from '@arrakis/backend/domain';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type {
  MyRegistration,
  RegisteredPlayer,
  RegistrationActions,
  RegistrationFailure,
} from '../shared/registration/registration.ts';
import type { Account } from './account.ts';
import { CommandFailed } from './admin-source.ts';
import { useAccount, useAuthSource, useDataSource, type Loaded } from './DataContext.tsx';
import { rememberReturnPath } from './discord-return.ts';

/** Les inscrits d'une édition, l'inscription de l'utilisateur, et ce qu'il peut en faire. */
export interface Registrations {
  /** Les inscrits ; la donnée est null tant que la base en ligne n'a pas la vue (ADR 0054). */
  readonly registered: Loaded<readonly RegisteredPlayer[] | null>;
  readonly mine: MyRegistration;
  readonly actions: RegistrationActions;
}

/** Ce qu'on a lu, et de quoi : l'édition, et le compte pour sa propre inscription. */
interface Read<T> {
  readonly of: string;
  readonly loaded: Loaded<T>;
}

/** Ce que l'écran dit de chaque raison du serveur (ADR 0026). */
const FAILURES: Readonly<Record<string, RegistrationFailure>> = {
  edition_full: 'full',
  forbidden: 'notMember',
  conflict: 'closed',
  season_closed: 'closed',
  not_found: 'closed',
  unauthenticated: 'sessionExpired',
};

const failureOf = (error: unknown): RegistrationFailure =>
  (error instanceof CommandFailed && error.reason !== undefined
    ? FAILURES[error.reason]
    : undefined) ?? 'other';

const settled = <T>(reading: Promise<T>): Promise<Loaded<T>> =>
  reading.then(
    (data) => ({ status: 'ready', data }),
    () => ({ status: 'error' }),
  );

/**
 * Les inscriptions d'une édition, pour toute page qui les propose. Rien n'est
 * lu si elles ne sont pas ouvertes (`open`).
 */
export function useRegistrations(editionId: string, open: boolean): Registrations {
  const source = useDataSource();
  const auth = useAuthSource();
  const { account } = useAccount();
  const { pathname, search } = useLocation();
  const [list, setList] = useState<Read<readonly RegisteredPlayer[] | null> | null>(null);
  const [role, setRole] = useState<Read<DesiredRole | null> | null>(null);

  const accountId =
    account.status === 'signedIn' && account.user.role !== null ? account.user.accountId : null;
  const roleOf = `${accountId ?? ''} ${editionId}`;

  useEffect(() => {
    if (!open) return;
    let current = true;
    void settled(source.loadRegistrations(editionId)).then((loaded) => {
      if (current) setList({ of: editionId, loaded });
    });
    return () => {
      current = false;
    };
  }, [source, editionId, open]);

  useEffect(() => {
    if (!open || accountId === null) return;
    let current = true;
    void settled(auth.myRegistration(editionId)).then((loaded) => {
      if (current) setRole({ of: `${accountId} ${editionId}`, loaded });
    });
    return () => {
      current = false;
    };
  }, [auth, accountId, editionId, open]);

  /** Envoie une commande, puis relit : le serveur décide, l'écran montre ce qu'il a gardé. */
  const send = async (command: () => Promise<void>): Promise<RegistrationFailure | null> => {
    const failure = await command().then(() => null, failureOf);
    const [newList, newRole] = await Promise.all([
      settled(source.loadRegistrations(editionId)),
      settled(auth.myRegistration(editionId)),
    ]);
    setList({ of: editionId, loaded: newList });
    setRole({ of: roleOf, loaded: newRole });
    return failure;
  };

  return {
    registered: list?.of === editionId ? list.loaded : { status: 'loading' },
    mine: myRegistration(account, role?.of === roleOf ? role.loaded : { status: 'loading' }),
    actions: {
      async signIn() {
        rememberReturnPath(`${pathname}${search}`);
        return auth.signIn().then(
          () => null,
          () => 'signIn' as const,
        );
      },
      register: (wanted) => send(() => auth.register(editionId, wanted)),
      unregister: () => send(() => auth.unregister(editionId)),
    },
  };
}

function myRegistration(account: Account, role: Loaded<DesiredRole | null>): MyRegistration {
  if (account.status === 'signedOut') return { status: 'signedOut' };
  if (account.status === 'unknown') {
    return { status: account.savedSession ? 'loading' : 'signedOut' };
  }
  if (account.status === 'error') return { status: 'unavailable' };
  if (account.user.role === null) return { status: 'notMember' };
  if (role.status === 'loading') return { status: 'loading' };
  if (role.status === 'error') return { status: 'unavailable' };
  return { status: 'ready', role: role.data, withoutCard: account.card.status === 'none' };
}
