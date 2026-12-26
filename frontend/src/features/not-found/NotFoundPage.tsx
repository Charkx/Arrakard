import { useI18n } from '../../shared/i18n/i18n.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { usePageTitle } from '../../shared/page-title.ts';

/** La page d'une adresse que le site ne connaît pas. */
export function NotFoundPage() {
  const { t } = useI18n();
  usePageTitle(t('notFound.title'));
  return (
    <NotFound
      title={t('notFound.title')}
      message={t('notFound.message')}
      back={t('notFound.toHome')}
      to="/"
    />
  );
}
