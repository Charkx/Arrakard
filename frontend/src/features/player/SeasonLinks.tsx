import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { PlayerSeason } from './player.ts';

/**
 * La carrière, puis chaque saison jouée. Chacune a son adresse : elle garde l'onglet ouvert, mais
 * ni la page ni les filtres de l'historique, qui ne parlent plus des mêmes parties.
 */
export function SeasonLinks({
  seasons,
  selected,
}: {
  readonly seasons: readonly PlayerSeason[];
  /** Null : la carrière. */
  readonly selected: PlayerSeason | null;
}) {
  const { t } = useI18n();
  const [params] = useSearchParams();
  // Une seule saison : elle est toute sa carrière.
  if (seasons.length < 2) return null;

  const searchOf = (seasonId: string | null) => {
    const tab = params.get('tab');
    const search = new URLSearchParams({
      ...(tab !== null && { tab }),
      ...(seasonId !== null && { season: seasonId }),
    });
    return `?${search.toString()}`;
  };
  return (
    <nav className="ak-filters pp-seasons" aria-label={t('album.seasons')}>
      {[{ seasonId: null, name: t('profile.allTime') }, ...seasons].map(({ seasonId, name }) => (
        <Link
          key={seasonId}
          className="ak-tab"
          to={{ search: searchOf(seasonId) }}
          aria-current={seasonId === (selected?.seasonId ?? null) ? 'page' : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
