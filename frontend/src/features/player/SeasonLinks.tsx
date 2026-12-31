import { Link } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { PlayerSeason } from './player.ts';

/**
 * L'adresse de la carrière (null) ou d'une saison, sur la page ouverte. Elle ne garde ni la page ni
 * les filtres de l'historique, qui ne parlent plus des mêmes parties.
 */
export const seasonSearch = (seasonId: string | null): string =>
  seasonId === null ? '?' : `?${new URLSearchParams({ season: seasonId }).toString()}`;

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
  return (
    <nav className="ak-filters pp-seasons" aria-label={t('nav.seasons')}>
      {[{ seasonId: null, name: t('profile.allTime') }, ...seasons].map(({ seasonId, name }) => (
        <Link
          key={seasonId}
          className="ak-tab"
          to={{ search: seasonSearch(seasonId) }}
          aria-current={seasonId === (selected?.seasonId ?? null) ? 'page' : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
