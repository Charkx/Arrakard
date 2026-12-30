import { Link } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { NamedTeam } from '../../shared/identity/NamedTeam.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { TeamPlayer } from './edition.ts';

/** Une équipe et son bilan. */
export interface TeamRow {
  readonly rank: number;
  readonly team: string;
  readonly permanent: TeamWithColor | undefined;
  readonly players: readonly TeamPlayer[];
  readonly wins: number;
  readonly losses: number;
  /** Ce qu'elle a gagné de plus que ce qu'elle a perdu, en manches ou en kills. */
  readonly difference: number;
}

/** Les équipes d'une édition, de la première à la dernière, avec les visages de leurs joueurs. */
export function TeamTable({
  name,
  columns: [record, difference],
  rows,
  hasProfile,
}: {
  readonly name: string;
  readonly columns: readonly [string, string];
  readonly rows: readonly TeamRow[];
  readonly hasProfile: HasProfile;
}) {
  const { t, language } = useI18n();
  const signed = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    signDisplay: 'exceptZero',
  });
  return (
    <table className="ev-team-table" aria-label={name}>
      <thead>
        <tr>
          <th scope="col">{t('edition.col.rank')}</th>
          <th scope="col">{t('edition.col.team')}</th>
          <th scope="col">{record}</th>
          <th scope="col">{difference}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.team}>
            <td>{row.rank}</td>
            <td>
              <div className="ev-team">
                <NamedTeam team={row.team} permanent={row.permanent} className="ev-team-link" />
                {row.players.length > 0 && <Faces players={row.players} hasProfile={hasProfile} />}
              </div>
            </td>
            <td className="ev-team-record">
              {t('edition.record', { wins: row.wins, losses: row.losses })}
            </td>
            <td>{signed.format(row.difference)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Les joueurs d'une équipe, en avatars qui mènent à leur fiche s'ils en ont une. */
function Faces({
  players,
  hasProfile,
}: {
  readonly players: readonly TeamPlayer[];
  readonly hasProfile: HasProfile;
}) {
  return (
    <ul className="ev-faces">
      {players.map(({ playerId, nickname, role, card }) => {
        const avatar = (
          <PlayerAvatar
            playerId={playerId}
            nickname={nickname}
            tier={card?.tier ?? null}
            role={role}
          />
        );
        return (
          <li key={playerId}>
            {hasProfile(playerId) ? (
              <Link to={`/player/${playerId}`} aria-label={nickname} title={nickname}>
                {avatar}
              </Link>
            ) : (
              <span role="img" aria-label={nickname} title={nickname}>
                {avatar}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
