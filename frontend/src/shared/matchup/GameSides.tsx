import {
  computeTotals,
  teamKey,
  type MatchResult,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import { ChampionIcon } from '../components/ChampionIcon.tsx';
import { useI18n, useOneDecimal } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerLink, type HasProfile } from '../identity/PlayerLink.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import { RoleIcon } from '../identity/RoleIcon.tsx';
import './game-sides.css';

/** Ce qu'un joueur a fait dans une manche. */
interface GamePlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  /** Absent tant que la base en ligne n'a pas la migration de l'or (ticket #282). */
  readonly gold?: number;
}

/** Une manche et ses dix joueurs, ligne de rôle par ligne de rôle. */
export interface TenPlayers {
  readonly teamA: string;
  readonly teamB: string;
  readonly winnerTeam: string;
  readonly lines: readonly {
    readonly role: Role;
    readonly a: GamePlayer | null;
    readonly b: GamePlayer | null;
  }[];
}

/** Le palier d'un joueur dans la saison de l'édition ; null sans note. */
export type TierOf = (playerId: string) => Tier | null;

/** Les deux équipes d'une manche, le vainqueur d'abord. */
export function GameSides({
  game: { teamA, teamB, winnerTeam, lines },
  tierOf,
  hasProfile = () => true,
  highlighted,
}: {
  readonly game: TenPlayers;
  readonly tierOf: TierOf;
  /** Absent : la page ne sait pas qui est archivé, chacun garde son lien. */
  readonly hasProfile?: HasProfile;
  /** Le joueur dont on lit la page : sa ligne ressort. */
  readonly highlighted?: string;
}) {
  const isWinner = (team: string) => teamKey(team) === teamKey(winnerTeam);
  const sides = [
    { team: teamA, players: lines.map(({ role, a }) => ({ role, player: a })) },
    { team: teamB, players: lines.map(({ role, b }) => ({ role, player: b })) },
  ].sort((x, y) => Number(isWinner(y.team)) - Number(isWinner(x.team)));
  return (
    <div className="ak-game-sides">
      {sides.map(({ team, players }, i) => (
        <SideTable
          key={i}
          team={team}
          hasWon={isWinner(team)}
          players={players}
          tierOf={tierOf}
          hasProfile={hasProfile}
          highlighted={highlighted}
        />
      ))}
    </div>
  );
}

function SideTable({
  team,
  hasWon,
  players,
  tierOf,
  hasProfile,
  highlighted,
}: {
  readonly team: string;
  readonly hasWon: boolean;
  readonly players: readonly { readonly role: Role; readonly player: GamePlayer | null }[];
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
  readonly highlighted: string | undefined;
}) {
  const { t } = useI18n();
  const title = `${team} · ${t(hasWon ? 'match.win' : 'match.loss')}`;
  const oneDecimal = useOneDecimal();
  // La base en ligne ne donne pas l'or avant sa migration : pas de colonne vide.
  const hasGold = players.some(({ player }) => player?.gold !== undefined);
  return (
    <table className="ak-game-side" aria-label={title}>
      <caption className={hasWon ? 'ak-game-won' : 'ak-game-lost'}>{title}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{t('lb.role')}</th>
          <th scope="col">{t('profile.col.champion')}</th>
          <th scope="col">{t('edition.col.player')}</th>
          <th scope="col">{t('edition.col.kda')}</th>
          <th scope="col">{t('series.col.ratio')}</th>
          {hasGold && <th scope="col">{t('series.col.gold')}</th>}
        </tr>
      </thead>
      <tbody>
        {players.map(({ role, player }) => (
          <tr
            key={role}
            className={player?.playerId === highlighted ? 'ak-game-highlighted' : undefined}
          >
            <td className="ak-game-role">
              <RoleIcon role={role} />
            </td>
            {player === null ? (
              <td colSpan={hasGold ? 5 : 4}>—</td>
            ) : (
              <>
                <td className="ak-game-champion">
                  <ChampionIcon champion={player.champion} />
                </td>
                <td className="ak-game-player">
                  <span>
                    <PlayerAvatar
                      playerId={player.playerId}
                      nickname={player.nickname}
                      tier={tierOf(player.playerId)}
                    />
                    <PlayerName nickname={player.nickname}>
                      <PlayerLink {...player} hasProfile={hasProfile} />
                    </PlayerName>
                  </span>
                </td>
                <td>
                  {player.kills}/{player.deaths}/{player.assists}
                </td>
                <td>{oneDecimal(computeTotals([player]).kda)}</td>
                {hasGold && (
                  <td>
                    {player.gold === undefined
                      ? '—'
                      : t('series.gold', { n: oneDecimal(player.gold / 1000) })}
                  </td>
                )}
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
