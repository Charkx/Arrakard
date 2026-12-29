import {
  computeTotals,
  teamKey,
  type EditionType,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { RoleIcon } from '../../shared/identity/RoleIcon.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import type { SeriesRow } from '../../shared/matchup/series-rows.ts';
import type { EditionMatch, MatchPlayer } from './edition.ts';

/** Le palier d'un joueur dans la saison de l'édition ; null sans note. */
export type TierOf = (playerId: string) => Tier | null;

const minutes = (seconds: number) => Math.round(seconds / 60);

/**
 * Une série et son score (maquette : `evenement-serie-ouverte`) ; ouverte, ses manches et les dix
 * joueurs de chacune. Le bouton couvre la ligne sans la contenir, et les équipes passent devant :
 * un lien dans un bouton, ou dans un `<summary>`, n'est pas toujours annoncé ni atteint.
 */
export function SeriesLine({
  row: { score, round, matchday, bestOf, games },
  type,
  colors,
  tierOf,
}: {
  readonly row: SeriesRow<EditionMatch>;
  readonly type: EditionType;
  readonly colors: readonly TeamWithColor[];
  readonly tierOf: TierOf;
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const lineId = `${id}-line`;
  const gamesId = `${id}-games`;
  const [first] = games;
  const isSingle = bestOf === 1 && games.length === 1;
  const about = [
    round !== null
      ? // Une In House n'a pas de tableau : sa finale est « la finale ».
        t(type === 'inhouse' ? 'edition.final' : `series.round.${round}`)
      : matchday !== null && t('edition.matchday', { n: matchday }),
    // Le format d'un match simple n'apprend rien : sa durée, si.
    isSingle && first
      ? t('series.minutes', { n: minutes(first.durationSeconds) })
      : bestOf !== null && t('series.bestOf', { n: bestOf }),
  ].filter((part) => part !== false);

  return (
    <div className="ev-match">
      <div className="ev-match-head">
        <button
          type="button"
          className="ev-match-toggle"
          aria-labelledby={lineId}
          aria-expanded={isOpen}
          aria-controls={gamesId}
          onClick={() => {
            setIsOpen(!isOpen);
          }}
        />
        <div id={lineId} className="ev-match-line">
          <MatchupTeams score={score} colors={colors} />
          <MatchupNote about={about.length === 0 ? null : about.join(' · ')} games={games} />
        </div>
      </div>
      <div id={gamesId} className="ev-games" hidden={!isOpen}>
        {games.map((game, i) => (
          <Game key={game.matchId} game={game} number={isSingle ? null : i + 1} tierOf={tierOf} />
        ))}
      </div>
    </div>
  );
}

/** Une manche : son numéro, sa durée et son MVP, puis les deux équipes, le vainqueur d'abord. */
function Game({
  game,
  number,
  tierOf,
}: {
  readonly game: EditionMatch;
  /** Null pour un match simple : la ligne a déjà tout dit. */
  readonly number: number | null;
  readonly tierOf: TierOf;
}) {
  const { t } = useI18n();
  const { teamA, teamB, winnerTeam, lines, mvp } = game;
  const isWinner = (team: string) => teamKey(team) === teamKey(winnerTeam);
  const sides = [
    { team: teamA, players: lines.map(({ role, a }) => ({ role, player: a })) },
    { team: teamB, players: lines.map(({ role, b }) => ({ role, player: b })) },
  ].sort((x, y) => Number(isWinner(y.team)) - Number(isWinner(x.team)));
  return (
    <div className="ev-game">
      {number !== null && (
        <p className="ev-game-head">
          <strong>{t('series.game', { n: number })}</strong>{' '}
          {t('series.minutes', { n: minutes(game.durationSeconds) })}
          {mvp !== null && ` · ${t('edition.mvpNamed', { name: mvp })}`}
        </p>
      )}
      <div className="ev-sides">
        {sides.map(({ team, players }, i) => (
          <SideTable
            key={i}
            team={team}
            hasWon={isWinner(team)}
            players={players}
            tierOf={tierOf}
          />
        ))}
      </div>
    </div>
  );
}

function SideTable({
  team,
  hasWon,
  players,
  tierOf,
}: {
  readonly team: string;
  readonly hasWon: boolean;
  readonly players: readonly { readonly role: Role; readonly player: MatchPlayer | null }[];
  readonly tierOf: TierOf;
}) {
  const { t, language } = useI18n();
  const title = `${team} · ${t(hasWon ? 'match.win' : 'match.loss')}`;
  const oneDecimal = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  // La base en ligne ne donne pas l'or avant sa migration : pas de colonne vide.
  const hasGold = players.some(({ player }) => player?.gold !== undefined);
  return (
    <table className="ev-side" aria-label={title}>
      <caption className={hasWon ? 'ev-won' : 'ev-lost'}>{title}</caption>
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
          <tr key={role}>
            <td className="ev-side-role">
              <RoleIcon role={role} />
            </td>
            {player === null ? (
              <td colSpan={hasGold ? 5 : 4}>—</td>
            ) : (
              <>
                <td className="ev-side-champion">
                  <ChampionIcon champion={player.champion} />
                </td>
                <td className="ev-side-player">
                  <span>
                    <PlayerAvatar
                      playerId={player.playerId}
                      nickname={player.nickname}
                      tier={tierOf(player.playerId)}
                    />
                    <PlayerName nickname={player.nickname}>
                      <Link to={`/player/${player.playerId}`}>{player.nickname}</Link>
                    </PlayerName>
                  </span>
                </td>
                <td>
                  {player.kills}/{player.deaths}/{player.assists}
                </td>
                <td>{oneDecimal.format(computeTotals([player]).kda)}</td>
                {hasGold && (
                  <td>
                    {player.gold === undefined
                      ? '—'
                      : t('series.gold', { n: oneDecimal.format(player.gold / 1000) })}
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
