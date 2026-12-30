import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerLink, type HasProfile } from '../../shared/identity/PlayerLink.tsx';
import type { StandingRow } from './edition.ts';

/** Le classement de soirée (glossaire), tel que la base l'a calculé. */
export function Standings({
  rows,
  name,
  hasProfile,
}: {
  readonly rows: readonly StandingRow[];
  /** Son nom affiché, qui dépend du type de l'édition. */
  readonly name: string;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  return (
    <div className="ev-soiree-scroll">
      <table className="ev-soiree-table" aria-label={name}>
        <thead>
          <tr>
            <th scope="col">{t('edition.col.rank')}</th>
            <th scope="col">{t('edition.col.player')}</th>
            <th scope="col">{t('edition.col.record')}</th>
            <th scope="col">{t('edition.col.kda')}</th>
            <th scope="col" className="ev-soiree-hide-sm">
              {t('edition.col.resultPoints')}
            </th>
            <th scope="col" className="ev-soiree-hide-sm">
              {t('edition.col.statPoints')}
            </th>
            <th scope="col" className="ev-soiree-hide-sm">
              {t('edition.col.mvpPoints')}
            </th>
            <th scope="col">{t('edition.col.points')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.playerId}>
              <td className="ev-standings-rank">{row.rank}</td>
              <td>
                <div className="ev-team-cell">
                  <ChampionIcon champion={row.champion} decorative />
                  <div className="ev-player">
                    <PlayerLink
                      className="ev-team-link"
                      playerId={row.playerId}
                      nickname={row.nickname}
                      hasProfile={hasProfile}
                    />
                    <span className="ev-standings-detail">
                      {t(`lb.role.${row.role}`)} · {row.team}
                      {row.isEventMvp && (
                        <>
                          {' · '}
                          <strong>{t('edition.mvp')}</strong>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </td>
              <td>
                {row.wins} - {row.losses}
              </td>
              <td>
                {row.kills}/{row.deaths}/{row.assists}
              </td>
              <td className="ev-soiree-hide-sm">{row.resultPoints}</td>
              <td className="ev-soiree-hide-sm">{row.statPoints}</td>
              <td className="ev-soiree-hide-sm">
                {row.mvpPoints > 0 ? `+${String(row.mvpPoints)}` : '—'}
              </td>
              <td className="ev-soiree-pts">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
