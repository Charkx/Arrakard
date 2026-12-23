import { Link } from 'react-router-dom';
import { championIconUrl } from '../../shared/champions.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { StandingRow } from './edition.ts';

/** Le classement de soirée (glossaire), tel que la base l'a calculé. */
export function Standings({ rows }: { readonly rows: readonly StandingRow[] }) {
  const { t } = useI18n();
  return (
    <div className="ev-soiree-scroll">
      <table className="ev-ranking-table ev-soiree-table" aria-label={t('edition.standings')}>
        <thead>
          <tr>
            <th scope="col">{t('edition.col.rank')}</th>
            <th scope="col">{t('edition.col.player')}</th>
            <th scope="col" className="ev-soiree-hide-sm">
              {t('edition.col.role')}
            </th>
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
            <tr
              key={row.playerId}
              className={`${row.isEventMvp ? 'ev-row-highlight' : ''}${row.rank <= 3 ? ` ev-soiree-rank-${String(row.rank)}` : ''}`}
            >
              <td>
                <span
                  className={`ev-rank-num ${row.rank <= 3 ? `ev-rank-${String(row.rank)} medal` : 'ev-rank-n'}`}
                >
                  {row.rank}
                </span>
              </td>
              <td>
                <div className="ev-team-cell">
                  <img
                    src={championIconUrl(row.champion)}
                    alt=""
                    className="ev-soiree-champ"
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.style.visibility = 'hidden';
                    }}
                  />
                  <Link className="ev-team-link" to={`/player/${row.playerId}`}>
                    {row.nickname}
                  </Link>
                  <span className="ev-soiree-team">{row.team}</span>
                  {row.isEventMvp && (
                    <span className="ev-row-badge ev-badge-champion">🏆 {t('edition.mvp')}</span>
                  )}
                </div>
              </td>
              <td className="ev-soiree-hide-sm">
                <span className="ev-role-pill">{row.role}</span>
              </td>
              <td className="ev-soiree-record">
                <span className="ev-wins">{row.wins}</span>
                <span className="ev-losses"> - {row.losses}</span>
              </td>
              <td className="ev-soiree-kda">
                {row.kills}/{row.deaths}/{row.assists}
              </td>
              <td className="ev-soiree-hide-sm ev-soiree-sub">{row.resultPoints}</td>
              <td className="ev-soiree-hide-sm ev-soiree-sub">{row.statPoints}</td>
              <td className="ev-soiree-hide-sm ev-soiree-sub">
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
