import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { PlayerSeason } from './player.ts';

/**
 * L'adresse de la carrière (null) ou d'une saison, sur la page ouverte. Elle garde l'onglet ouvert,
 * mais ni la page ni les filtres de l'historique, qui ne parlent plus des mêmes parties.
 */
export function useSeasonSearch(): (seasonId: string | null) => string {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  return (seasonId) => {
    const search = new URLSearchParams({
      ...(tab !== null && { tab }),
      ...(seasonId !== null && { season: seasonId }),
    });
    return `?${search.toString()}`;
  };
}

/** La carrière, puis chaque saison jouée. */
export function SeasonLinks({
  seasons,
  selected,
}: {
  readonly seasons: readonly PlayerSeason[];
  /** Null : la carrière. */
  readonly selected: PlayerSeason | null;
}) {
  const { t } = useI18n();
  const searchOf = useSeasonSearch();
  return (
    <nav className="ak-filters pp-seasons" aria-label={t('nav.seasons')}>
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
