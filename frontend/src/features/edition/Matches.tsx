import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { formatDuration } from '../../shared/duration.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import { toRows } from '../../shared/matchup/rows.ts';
import { leftToPlay, type ScheduledMatch } from '../../shared/scheduled-matches.ts';
import {
  byMatchday,
  scheduledByMatchday,
  type EditionMatch,
  type MatchPlayer,
  type MatchRow,
} from './edition.ts';

/**
 * L'onglet Matchs : une ligne par match ou par finale. Une ligue les groupe par journée ; ses
 * matchs à venir suivent, à part, même quand leur journée a déjà des matchs joués. Annulés ou
 * perdus par forfait (ADR 0064), ils ne sont plus à venir : ils rejoignent leur journée.
 */
export function Matches({
  matches,
  scheduled,
  streamed,
  inMatchdays,
  colors,
}: {
  readonly matches: readonly EditionMatch[];
  readonly scheduled: readonly ScheduledMatch[];
  readonly streamed: boolean;
  readonly inMatchdays: boolean;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const rows = toRows(matches);
  if (!inMatchdays) return <Rows rows={rows} colors={colors} />;
  const ruled = scheduled.filter(({ ruling }) => ruling !== null);
  return (
    <div className="ev-matchdays">
      {byMatchday(rows, ruled).map((day) => {
        if (day.matchday === null)
          return <Rows key="sans-journee" rows={day.rows} colors={colors} />;
        const title = t('edition.matchday', { n: day.matchday });
        return (
          <section key={day.matchday} aria-label={title}>
            <SectionTitle>{title}</SectionTitle>
            <Rows rows={day.rows} ruled={day.ruled} colors={colors} />
          </section>
        );
      })}
      {scheduledByMatchday(leftToPlay(scheduled)).map((day) => {
        const title = t('edition.matchday.scheduled', { n: day.matchday });
        return (
          <section key={`a-venir-${String(day.matchday)}`} aria-label={title}>
            <SectionTitle>{title}</SectionTitle>
            <Block>
              <ol className="ev-matches ev-scheduled">
                {day.matches.map((match) => (
                  <li key={match.scheduledMatchId}>
                    <ScheduledMatchup match={match} streamed={streamed} colors={colors} />
                  </li>
                ))}
              </ol>
            </Block>
          </section>
        );
      })}
    </div>
  );
}

function Rows({
  rows,
  ruled = [],
  colors,
}: {
  readonly rows: readonly MatchRow[];
  readonly ruled?: readonly ScheduledMatch[];
  readonly colors: readonly TeamWithColor[];
}) {
  return (
    <Block>
      <ol className="ev-matches">
        {rows.map((row) => (
          <li key={row.games[0]?.matchId}>
            <Match row={row} colors={colors} />
          </li>
        ))}
        {ruled.map((match) => (
          <li key={match.scheduledMatchId} className="ev-ruled">
            <ScheduledMatchup match={match} colors={colors} />
          </li>
        ))}
      </ol>
    </Block>
  );
}

/**
 * Une affiche et son score ; dépliée, le détail de chacune de ses manches. Le bouton couvre la
 * ligne sans la contenir, et les équipes passent devant : un lien dans un bouton, ou dans un
 * `<summary>`, n'est pas toujours annoncé ni atteint.
 */
function Match({
  row,
  colors,
}: {
  readonly row: MatchRow;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const { score, isFinal, games } = row;
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  const lineId = `${id}-line`;
  const gamesId = `${id}-games`;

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
          <MatchupNote about={isFinal ? t('edition.final') : null} games={games} />
        </div>
      </div>
      <div id={gamesId} hidden={!isOpen}>
        {games.map((game) => (
          <Game key={game.matchId} game={game} />
        ))}
      </div>
    </div>
  );
}

/** Le détail d'une manche : son résultat, sa durée, puis ses lignes de rôle. */
function Game({ game }: { readonly game: EditionMatch }) {
  const { t } = useI18n();
  const about = [
    t('edition.match', { n: game.matchNumber }),
    t('edition.versus', { a: game.teamA, b: game.teamB }),
    t('edition.won', { team: game.winnerTeam }),
    ...(game.mvp === null ? [] : [t('edition.mvpNamed', { name: game.mvp })]),
    formatDuration(game.durationSeconds),
  ];
  return (
    <div className="ev-game">
      <p className="ev-game-head">{about.join(' · ')}</p>
      {game.lines.map((line) => (
        <div key={line.role} className="ev-game-line">
          <Performance player={line.a} side="a" />
          <span className="ev-role-pill">{line.role}</span>
          <Performance player={line.b} side="b" />
        </div>
      ))}
    </div>
  );
}

function Performance({
  player,
  side,
}: {
  readonly player: MatchPlayer | null;
  readonly side: 'a' | 'b';
}) {
  if (!player) return <div className={`ev-perf ev-perf-${side}`}>—</div>;
  return (
    <div className={`ev-perf ev-perf-${side}${player.result === 'win' ? ' win' : ''}`}>
      <ChampionIcon champion={player.champion} />
      <Link className="ev-perf-name" to={`/player/${player.playerId}`}>
        {player.nickname}
      </Link>
      <span className="ev-perf-kda">
        {player.kills}/{player.deaths}/{player.assists}
      </span>
    </div>
  );
}
