import { useEffect, useRef, useState } from 'react';
import { useAdminSource, useAuthSource } from '../../data/DataContext.tsx';
import type { AdminSource } from '../../data/admin-source.ts';
import { isFreshAdmin } from './admin.ts';

export type AdminData<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'refused' }
  | { readonly status: 'error' }
  | {
      readonly status: 'ready';
      readonly data: T;
      /** Où en est la relecture : en échec, les données montrées sont encore les anciennes. */
      readonly reread: 'none' | 'pending' | 'failed';
    };

type Load<T> = (admin: AdminSource) => Promise<T>;

/**
 * Ce qu'une page admin lit, pour un admin à jour seulement (ADR 0030) ;
 * `reload` relit après une commande réussie, le serveur dit ce qui a changé, ou après un échec.
 * Une relecture en échec garde les données, et la saisie de l'admin avec elles.
 * `load` doit être stable (une fonction du module) : sa nouvelle valeur relit tout.
 */
export function useAdminData<T>(load: Load<T>) {
  const auth = useAuthSource();
  const admin = useAdminSource();
  const [state, setState] = useState<AdminData<T>>({ status: 'loading' });
  const [version, setVersion] = useState(0);
  /** La lecture dont viennent les données montrées. */
  const shown = useRef<Load<T> | null>(null);

  useEffect(() => {
    let current = true;
    const run = async (): Promise<AdminData<T>> =>
      isFreshAdmin(await auth.currentUser())
        ? { status: 'ready', data: await load(admin), reread: 'none' }
        : { status: 'refused' };
    run().then(
      (loaded) => {
        if (!current) return;
        shown.current = load;
        setState(loaded);
      },
      () => {
        if (!current) return;
        // Les données d'une autre édition, elles, ne se gardent pas.
        const keep = shown.current === load;
        setState((before) =>
          keep && before.status === 'ready' ? { ...before, reread: 'failed' } : { status: 'error' },
        );
      },
    );
    return () => {
      current = false;
    };
  }, [auth, admin, load, version]);

  const reload = () => {
    // Après un échec, on revoit le chargement ; sinon, la page reste affichée pendant la relecture.
    setState((before) =>
      before.status === 'ready' ? { ...before, reread: 'pending' } : { status: 'loading' },
    );
    setVersion((v) => v + 1);
  };
  return { state, reload, reread: state.status === 'ready' ? state.reread : 'none' };
}
