import type { MatchupScore } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { formatDuration } from '../../shared/duration.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { teamColorOf, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import {
  byMatchday,
  toRows,
  type EditionMatch,
  type MatchPlayer,
  type MatchRow,
} from './edition.ts';

/** L'onglet Matchs : une ligne par match ou par finale ; une ligue les groupe par journée. */
export function Matches({
  matches,
  inMatchdays,
  colors,
}: {
  readonly matches: readonly EditionMatch[];
  readonly inMatchdays: boolean;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const rows = toRows(matches);
  if (!inMatchdays) return <Rows rows={rows} colors={colors} />;
  return (
    <div className="ev-matchdays">
      {byMatchday(rows).map((day) => {
        if (day.matchday === null)
          return <Rows key="sans-journee" rows={day.rows} colors={colors} />;
        const title = t('edition.matchday', { n: day.matchday });
        return (
          <section key={day.matchday} aria-label={title}>
            <SectionTitle>{title}</SectionTitle>
            <Rows rows={day.rows} colors={colors} />
          </section>
        );
      })}
    </div>
  );
}

function Rows({
  rows,
  colors,
}: {
  readonly rows: readonly MatchRow[];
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
      </ol>
    </Block>
  );
}

/** Une affiche et son score ; dépliée, le détail de chacune de ses manches. */
function Match({
  row,
  colors,
}: {
  readonly row: MatchRow;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const { score, isFinal, games } = row;
  // Chaque manche de la finale a son MVP : le même joueur n'est nommé qu'une fois.
  const mvps = [...new Set(games.flatMap((game) => game.mvp ?? []))];

  return (
    <details className="ev-match">
      <summary>
        <span className="ev-match-teams">
          <Team score={score} side={0} colors={colors} />
          <span className="ev-score">
            <b className={score.winner === 0 ? 'win' : undefined}>{score.wins[0]}</b>–
            <b className={score.winner === 1 ? 'win' : undefined}>{score.wins[1]}</b>
          </span>
          <Team score={score} side={1} colors={colors} />
        </span>
        <span className="ev-match-note">
          {isFinal && t('edition.final')}
          {isFinal && mvps.length > 0 && ' · '}
          {mvps.length > 0 && (
            <>
              {t('edition.mvp')} <strong>{mvps.join(', ')}</strong>
            </>
          )}
        </span>
      </summary>
      {games.map((game) => (
        <Game key={game.matchId} game={game} />
      ))}
    </details>
  );
}

/** Une équipe et son écu. L'écu répète le nom : un lecteur d'écran l'ignore. */
function Team({
  score,
  side,
  colors,
}: {
  readonly score: MatchupScore;
  readonly side: 0 | 1;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const team = score.teams[side];
  const won = score.winner === side;
  return (
    <span className={`ev-side${won ? ' win' : ''}`}>
      <span className="ev-side-name">
        {team}
        {won && <span className="sr-only"> {t('edition.isWinner')}</span>}
      </span>
      <span aria-hidden="true">
        <TeamCrest teamTag={crestTagOf(team)} color={teamColorOf(colors, team)} />
      </span>
    </span>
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
