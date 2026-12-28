import { useEffect, useId, useRef } from 'react';
import type { CopyResult } from '../copy.ts';
import { useI18n } from '../i18n/i18n.tsx';
import '../registration/registration.css';
import './share.css';

/** « Partager » : copie un lien du site, par `useCopy`. `ShareResult` dit ce qu'il en est. */
export function ShareButton({ onClick }: { readonly onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="reg-button reg-button-quiet" onClick={onClick}>
      {t('share.button')}
    </button>
  );
}

/** Le lien est copié, ou il s'affiche pour être copié à la main. */
export function ShareResult({
  url,
  result,
}: {
  readonly url: string;
  /** Le dernier essai ; null avant le premier. */
  readonly result: CopyResult | null;
}) {
  const { t } = useI18n();
  return (
    <>
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà lue. */}
      <p className="share-news" aria-live="polite">
        {result?.copied === true && (
          // Un texte neuf à chaque copie : il réapparaît, et un lecteur d'écran le relit.
          <span key={result.attempt}>{t('share.copied')}</span>
        )}
      </p>
      {result?.copied === false && <LinkToCopy url={url} refusal={result} />}
    </>
  );
}

/** Le lien, sélectionné à chaque refus : il ne reste qu'à le copier à la main. */
function LinkToCopy({ url, refusal }: { readonly url: string; readonly refusal: CopyResult }) {
  const { t } = useI18n();
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, [refusal]);

  return (
    <div className="share-link">
      <label htmlFor={id}>{t('share.copyFailed')}</label>
      <input ref={field} id={id} type="text" readOnly value={url} />
    </div>
  );
}
