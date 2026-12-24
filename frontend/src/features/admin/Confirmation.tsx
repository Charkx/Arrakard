import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '../../shared/i18n/i18n.tsx';

/**
 * La question posée avant un geste qui ne s'annule pas. Le focus va à la question, pour
 * qu'un lecteur d'écran la lise ; Échap et « Annuler » la ferment.
 */
export function Confirmation({
  children,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  /** La question, et ce qu'il faut savoir avant d'y répondre. */
  readonly children: ReactNode;
  readonly confirmLabel: string;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const { t } = useI18n();
  const question = useRef<HTMLDivElement>(null);

  // À l'ouverture, puis après un refus : le bouton cliqué s'est désactivé entre-temps.
  useEffect(() => {
    if (!busy) question.current?.focus();
  }, [busy]);

  return (
    <div
      className="admin-confirm"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) onCancel();
      }}
    >
      <div ref={question} className="admin-confirm" tabIndex={-1}>
        {children}
      </div>
      <div className="auth-actions">
        <button type="button" className="auth-button" disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button
          type="button"
          className="auth-button auth-button-secondary"
          disabled={busy}
          onClick={onCancel}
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
