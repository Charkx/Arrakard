import { Link } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import type { LeagueTableRow } from '../../shared/league-table.ts';

/** Le classement de ligue (glossaire) : les équipes, leurs victoires et leurs défaites. */
export function LeagueTable({ rows }: { readonly rows: readonly LeagueTableRow[] }) {
  const { t } = useI18n();
  return (
    <div className="ev-soiree-scroll">
      <table className="ev-soiree-table" aria-label={t('edition.leagueStandings')}>
        <thead>
          <tr>
            <th scope="col">{t('edition.col.rank')}</th>
            <th scope="col">{t('edition.col.team')}</th>
            <th scope="col">
              <span aria-hidden="true">{t('edition.col.wins')}</span>
              <span className="sr-only">{t('team.wins')}</span>
            </th>
            <th scope="col">
              <span aria-hidden="true">{t('edition.col.losses')}</span>
              <span className="sr-only">{t('team.losses')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ rank, team, wins, losses, permanent }) => (
            <tr key={team}>
              <td className="ev-standings-rank">{rank}</td>
              <td>
                <div className="ev-team-cell">
                  {/* L'écu répète le nom : un lecteur d'écran l'ignore. */}
                  <span aria-hidden="true">
                    <TeamCrest
                      teamTag={permanent?.tag ?? crestTagOf(team)}
                      color={permanent?.color ?? undefined}
                    />
                  </span>
                  {permanent ? (
                    <Link className="ev-team-link" to={`/team/${permanent.id}`}>
                      {permanent.name}
                    </Link>
                  ) : (
                    <span className="ev-team-link">{team}</span>
                  )}
                </div>
              </td>
              <td className="ev-league-wins">{wins}</td>
              <td className="ev-league-losses">{losses}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
