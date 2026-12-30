import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { compareEditions } from '../../shared/edition-order.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';

const loadNeighbors = async (source: DataSource, editionId: string) => {
  const inOrder = (await source.loadEditions()).toSorted(compareEditions);
  const index = inOrder.findIndex((edition) => edition.editionId === editionId);
  return index === -1 ? null : { before: inOrder[index - 1], after: inOrder[index + 1] };
};

/** L'événement d'avant et celui d'après. Un passage de plus : sans la liste, il ne paraît pas. */
export function Neighbors({ editionId }: { readonly editionId: string }) {
  const { t } = useI18n();
  const loaded = useLoaded(loadNeighbors, editionId);
  if (loaded.status !== 'ready' || loaded.data === null) return null;
  const { before, after } = loaded.data;
  if (before === undefined && after === undefined) return null;
  return (
    <nav className="ev-neighbors" aria-label={t('edition.neighbors')}>
      {before && (
        <Link to={`/event/${before.editionId}`}>
          <span>{t('edition.before')}</span> {before.name}
        </Link>
      )}
      {after && (
        <Link className="ev-neighbor-after" to={`/event/${after.editionId}`}>
          <span>{t('edition.after')}</span> {after.name}
        </Link>
      )}
    </nav>
  );
}
