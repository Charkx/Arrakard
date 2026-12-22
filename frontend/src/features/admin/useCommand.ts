import { useState } from 'react';
import { CommandFailed } from '../../data/admin-source.ts';

/**
 * Envoie une commande au serveur et suit son sort : en cours, puis réussie ou
 * refusée, avec l'explication du serveur. Le serveur décide (ADR 0026).
 * `onStale` reçoit le refus d'une version périmée, si la page sait relire.
 */
export function useCommand(onChanged: () => void, onStale?: () => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const send = (action: () => Promise<void>, onSuccess?: () => void) => {
    setBusy(true);
    setFailure(null);
    action().then(
      () => {
        setBusy(false);
        onSuccess?.();
        onChanged();
      },
      (error: unknown) => {
        setBusy(false);
        if (onStale && error instanceof CommandFailed && error.staleVersion) {
          onStale();
          return;
        }
        setFailure(error instanceof Error ? error.message : String(error));
      },
    );
  };

  return { busy, failure, send };
}
