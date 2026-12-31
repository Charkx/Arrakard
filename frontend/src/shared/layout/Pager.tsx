import { useI18n } from '../i18n/i18n.tsx';
import './layout.css';

/** Les pages d'une liste ; rien s'il n'y en a qu'une. */
export function Pager({
  page,
  count,
  onChange,
}: {
  readonly page: number;
  readonly count: number;
  readonly onChange: (page: number) => void;
}) {
  const { t } = useI18n();
  if (count === 1) return null;
  const goTo = (target: number) => () => {
    onChange(target);
  };
  return (
    <nav className="ak-pager" aria-label={t('history.pages')}>
      <button type="button" disabled={page === 1} onClick={goTo(page - 1)}>
        {t('history.previous')}
      </button>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          aria-current={n === page ? 'page' : undefined}
          onClick={goTo(n)}
        >
          {n}
        </button>
      ))}
      <button type="button" disabled={page === count} onClick={goTo(page + 1)}>
        {t('history.next')}
      </button>
    </nav>
  );
}
