import { useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n.tsx';
import { EmptyBlock } from './EmptyBlock.tsx';
import { Failure } from './Failure.tsx';
import './layout.css';

/**
 * Une page, ou une partie de page, qui se lit dans la base : des blocs vides pendant
 * la lecture ; si elle échoue, un message et « Réessayer » ; sinon, `children`.
 */
export function LoadArea({
  status,
  error,
  onRetry,
  className,
  header,
  loading = <EmptyBlock />,
  part = false,
  quiet = false,
  rereadFailed = false,
  children,
}: {
  /** Tout autre état que l'attente et la panne montre `children`. */
  readonly status: 'loading' | 'error' | (string & {});
  readonly error: string;
  /** Relit. L'état doit repasser par `loading` : le bouton disparaît, un double clic ne relit rien. */
  readonly onRetry: () => void;
  readonly className?: string;
  /** Le titre de la page, qui reste dans tous les états. */
  readonly header?: ReactNode;
  readonly loading?: ReactNode;
  /** Déjà dans un bloc : le message ne s'en ajoute pas un autre. */
  readonly part?: boolean;
  /** La page vient de dire « Chargement… » : cette partie ne le répète pas. */
  readonly quiet?: boolean;
  /** Le contenu a été lu, mais pas relu : il reste, et l'échec se dit au-dessus. */
  readonly rereadFailed?: boolean;
  readonly children?: ReactNode;
}) {
  const { t } = useI18n();
  const area = useRef<HTMLDivElement>(null);

  const retry = () => {
    // Le bouton va disparaître : le focus passe à la zone, qui reste dans tous les états.
    // Elle ne le prend qu'à ce moment-là, pas à chaque clic dans la page.
    if (area.current) {
      area.current.tabIndex = -1;
      area.current.focus();
    }
    onRetry();
  };

  return (
    <div ref={area} className={['ak-load-area', className].filter(Boolean).join(' ')}>
      {header}
      {status === 'loading' && (
        <div className="ak-loading" aria-busy="true">
          {!quiet && (
            <p className="sr-only" role="status">
              {t('common.loading')}
            </p>
          )}
          {loading}
        </div>
      )}
      {(status === 'error' || rereadFailed) && (
        <Failure
          message={status === 'error' ? error : t('common.rereadFailed')}
          action={t('common.retry')}
          onAction={retry}
          inBlock={!part}
        />
      )}
      {status !== 'loading' && status !== 'error' && children}
    </div>
  );
}
