import { isEditionFull, type DesiredRole } from '@arrakis/backend/domain';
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
import type { AuthSource } from './auth-source.ts';
import {
  useAccount,
  useAuthSource,
  useDataSource,
  type Loaded,
  type Reading,
} from './DataContext.tsx';
import { rememberReturnPath } from './discord-return.ts';

/** Les inscrits d'une édition, l'inscription de l'utilisateur, et ce qu'il peut en faire. */
export interface Registrations {
  /** Les inscrits ; la donnée est null tant que la base en ligne n'a pas la vue (ADR 0054). */
  readonly registered: Reading<readonly RegisteredPlayer[] | null>;
  /** On peut s'y inscrire, et la base en ligne le sait déjà (ADR 0054). */
  readonly offered: boolean;
  /** Elle attend aussi les inscrits : avant, on ne sait pas si l'édition est pleine. */
  readonly mine: MyRegistration;
  /** L'édition a atteint sa capacité ; faux tant qu'on ne sait pas. */
  readonly full: boolean;
  readonly actions: RegistrationActions;
}

/** Ce qu'on a lu, et de quoi : l'édition, et le compte pour sa propre inscription. */
interface Read<T> {
  readonly of: string;
  readonly loaded: T;
}

/** Son rôle souhaité ; `expired` quand la connexion n'est plus valable. */
type MyRole = Loaded<DesiredRole | null> | { readonly status: 'expired' };

/** Ce que l'écran dit de chaque raison du serveur (ADR 0026). */
const FAILURES: Readonly<Record<string, RegistrationFailure>> = {
  edition_full: 'full',
  forbidden: 'notMember',
  conflict: 'closed',
  season_closed: 'closed',
  not_found: 'closed',
};

const failureOf = (error: unknown): RegistrationFailure =>
  (error instanceof CommandFailed && error.reason !== undefined
    ? FAILURES[error.reason]
    : undefined) ?? 'other';

/** Le serveur, ou la connexion elle-même, ne reconnaît plus personne. */
const isExpired = (error: unknown): boolean =>
  error instanceof CommandFailed && error.reason === 'unauthenticated';

const settled = <T>(reading: Promise<T>): Promise<Loaded<T>> =>
  reading.then(
    (data) => ({ status: 'ready', data }),
    () => ({ status: 'error' }),
  );

/**
 * Les inscriptions d'une édition, pour toute page qui les propose. Les inscrits
 * ne sont lus que si on les montre (`listed`), et la sienne que si l'on peut
 * encore y toucher (`open`) : deux règles du domaine.
 */
export function useRegistrations(
  { editionId, capacity }: { readonly editionId: string; readonly capacity: number | null },
  { listed, open }: { readonly listed: boolean; readonly open: boolean },
): Registrations {
  const source = useDataSource();
  const auth = useAuthSource();
  const { account } = useAccount();
  const { pathname, search } = useLocation();
  const [list, setList] = useState<Read<Loaded<readonly RegisteredPlayer[] | null>> | null>(null);
  const [role, setRole] = useState<Read<MyRole> | null>(null);
  /** « Réessayer » : les inscrits se relisent, sans remettre en attente le bouton d'inscription. */
  const [attempt, setAttempt] = useState(0);
  const [rereading, setRereading] = useState(false);

  const accountId =
    account.status === 'signedIn' && account.user.role !== null ? account.user.accountId : null;
  const roleOf = `${accountId ?? ''} ${editionId}`;

  useEffect(() => {
    if (!listed) return;
    let current = true;
    void settled(source.loadRegistrations(editionId)).then((loaded) => {
      if (!current) return;
      setList({ of: editionId, loaded });
      setRereading(false);
    });
    return () => {
      current = false;
    };
  }, [source, editionId, listed, attempt]);

  useEffect(() => {
    if (!open || accountId === null) return;
    let current = true;
    void readRole(auth, editionId).then((loaded) => {
      if (current) setRole({ of: `${accountId} ${editionId}`, loaded });
    });
    return () => {
      current = false;
    };
  }, [auth, accountId, editionId, open]);

  /**
   * Envoie une commande, puis relit : le serveur décide, l'écran montre ce qu'il a
   * gardé. Si c'est le rôle voulu (`wanted`), ce n'est pas un échec : la réponse
   * s'est perdue, ou c'était déjà fait depuis un autre onglet.
   */
  const send = async (
    command: () => Promise<void>,
    wanted: DesiredRole | null,
  ): Promise<RegistrationFailure | null> => {
    const refusal = await command().then(
      () => null,
      (error: unknown) => ({ expired: isExpired(error), failure: failureOf(error) }),
    );
    const [newList, newRole] = await Promise.all([
      settled(source.loadRegistrations(editionId)),
      refusal?.expired ? ({ status: 'expired' } as const) : readRole(auth, editionId),
    ]);
    setList({ of: editionId, loaded: newList });
    setRole({ of: roleOf, loaded: newRole });
    if (refusal === null || newRole.status === 'expired') return null;
    if (newRole.status === 'ready' && newRole.data === wanted) return null;
    // Ni réponse ni relecture : on ne sait pas, et l'écran le dit déjà.
    if (newRole.status === 'error' && refusal.failure === 'other') return null;
    return refusal.failure;
  };

  const read: Loaded<readonly RegisteredPlayer[] | null> =
    list?.of === editionId ? list.loaded : { status: 'loading' };
  const players = read.status === 'ready' ? read.data : undefined;

  return {
    registered: {
      ...(rereading ? { status: 'loading' } : read),
      retry: () => {
        setRereading(true);
        setAttempt((n) => n + 1);
      },
    },
    offered: open && players !== null,
    mine:
      read.status === 'loading'
        ? { status: 'loading' }
        : myRegistration(account, role?.of === roleOf ? role.loaded : { status: 'loading' }),
    full: players != null && isEditionFull(players.length, capacity),
    actions: {
      async signIn() {
        rememberReturnPath(`${pathname}${search}`);
        return auth.signIn().then(
          () => null,
          () => 'signIn' as const,
        );
      },
      register: (wanted) => send(() => auth.register(editionId, wanted), wanted),
      unregister: () => send(() => auth.unregister(editionId), null),
    },
  };
}

const readRole = (auth: AuthSource, editionId: string): Promise<MyRole> =>
  auth.myRegistration(editionId).then(
    (data) => ({ status: 'ready', data }),
    (error: unknown) => ({ status: isExpired(error) ? 'expired' : 'error' }),
  );

function myRegistration(account: Account, role: MyRole): MyRegistration {
  if (account.status === 'signedOut') return { status: 'signedOut' };
  if (account.status === 'unknown') {
    return { status: account.savedSession ? 'loading' : 'signedOut' };
  }
  if (account.status === 'error') return { status: 'unavailable' };
  if (account.user.role === null) return { status: 'notMember' };
  if (role.status === 'loading') return { status: 'loading' };
  if (role.status === 'expired') return { status: 'expired' };
  if (role.status === 'error') return { status: 'unavailable' };
  return { status: 'ready', role: role.data, withoutCard: account.card.status === 'none' };
}
