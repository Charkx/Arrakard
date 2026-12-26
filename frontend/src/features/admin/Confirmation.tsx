import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useEscape } from '../../shared/escape.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';

/**
 * La question posée avant un geste qui ne s'annule pas. Le focus va à la question, pour
 * qu'un lecteur d'écran la lise ; Échap et « Annuler » la ferment.
 */
export function Confirmation({
  children,
  confirmLabel,
  busy,
  incomplete = false,
  takesFocus = true,
  onConfirm,
  onCancel,
}: {
  /** La question, et ce qu'il faut savoir avant d'y répondre. */
  readonly children: ReactNode;
  readonly confirmLabel: string;
  readonly busy: boolean;
  /** Il manque un choix à la réponse : « oui » attend. */
  readonly incomplete?: boolean;
  /** Faux quand la question était déjà posée, et que l'admin y revient. */
  readonly takesFocus?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const question = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef(takesFocus);

  useEffect(() => {
    if (focusOnOpen.current) question.current?.focus();
  }, []);

  const cancel = () => {
    if (!busy) onCancel();
  };
  useEscape(true, cancel);

  return (
    <div className="admin-confirm">
      <div ref={question} className="admin-confirm" tabIndex={-1}>
        {children}
      </div>
      <div className="auth-actions">
        <button
          type="button"
          className="auth-button"
          aria-disabled={busy || incomplete}
          onClick={(event) => {
            // Le second clic d'un double clic sur le bouton qui a ouvert la question tombe
            // souvent ici : il ne vaut pas un « oui ». Au clavier, `detail` vaut 0.
            if (!incomplete && event.detail <= 1) onConfirm();
          }}
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          className="auth-button auth-button-secondary"
          aria-disabled={busy}
          onClick={cancel}
        >
          {t('admin.cancel')}
        </button>
      </div>
    </div>
  );
}

/**
 * Rend le focus au bouton qui a ouvert une confirmation, alors que celle-ci l'avait
 * remplacé : `ref` va sur le bouton, `giveBack` s'appelle en annulant.
 */
export function useFocusReturn() {
  const wanted = useRef(false);
  const ref = useCallback((button: HTMLButtonElement | null) => {
    if (button === null || !wanted.current) return;
    wanted.current = false;
    button.focus();
  }, []);
  const giveBack = () => {
    wanted.current = true;
  };
  return { ref, giveBack };
}
