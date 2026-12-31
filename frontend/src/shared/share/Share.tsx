import { useEffect, useId, useRef } from 'react';
import { Button } from '../components/Button.tsx';
import type { CopyResult } from '../copy.ts';
import { useI18n } from '../i18n/i18n.tsx';
import './share.css';

/** « Partager » : copie un lien du site, par `useCopy`. `ShareResult` dit ce qu'il en est. */
export function ShareButton({
  onClick,
  iconOnPhone = false,
}: {
  readonly onClick: () => void;
  /** Sur téléphone, une icône prend la place du mot, là où la page manque de largeur. */
  readonly iconOnPhone?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Button
      variant="quiet"
      className={iconOnPhone ? 'share-button--icon' : undefined}
      aria-label={t('share.button')}
      onClick={onClick}
    >
      <svg className="share-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l5 5-1.6 1.6-2.4-2.4V15h-2V6.2L8.6 8.6 7 7zM5 11h3v2H6.5v6.5h11V13H16v-2h3.5v10.5h-15V11z" />
      </svg>
      <span className="share-word">{t('share.button')}</span>
    </Button>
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
