import { useRef, useState } from 'react';
import { CommandFailed } from '../../data/admin-source.ts';

/**
 * Envoie une commande au serveur et suit son sort : en cours, puis réussie ou
 * refusée, avec l'explication du serveur. Le serveur décide (ADR 0026).
 * Un seul envoi à la fois : pendant `busy`, `send` ne fait rien. Le bouton se dit occupé par
 * `aria-disabled` et non `disabled`, qui lui ferait perdre le focus.
 * `onStale` reçoit le refus d'une version périmée, si la page sait relire.
 */
export function useCommand(onChanged: () => void, onStale?: () => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const sending = useRef(false);

  const send = <T>(action: () => Promise<T>, onSuccess?: (result: T) => void) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(null);
    action().then(
      (result) => {
        sending.current = false;
        setBusy(false);
        onSuccess?.(result);
        onChanged();
      },
      (error: unknown) => {
        sending.current = false;
        setBusy(false);
        if (onStale && error instanceof CommandFailed && error.staleVersion) {
          onStale();
          return;
        }
        setFailure(error instanceof Error ? error.message : String(error));
      },
    );
  };

  /** Oublie le dernier refus, quand l'admin change ce qu'il allait envoyer. */
  const clearFailure = () => {
    setFailure(null);
  };

  return { busy, failure, send, clearFailure };
}

/**
 * Pour une page qui relit l'édition, ou une liste que d'autres admins changent : `changedElsewhere` la relit après un
 * refus pour version périmée, et `stale` le dit jusqu'à la prochaine commande
 * réussie (`saved`).
 */
export function useStaleEdition(reload: () => void) {
  const [stale, setStale] = useState(false);
  return {
    stale,
    saved: () => {
      setStale(false);
      reload();
    },
    changedElsewhere: () => {
      setStale(true);
      reload();
    },
  };
}
