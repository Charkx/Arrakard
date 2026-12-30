import type { BracketCell } from '@arrakis/backend/domain';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { NamedTeam } from '../../shared/identity/NamedTeam.tsx';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import type { LeagueTableRow } from '../../shared/league-table.ts';
import type { SeriesRow } from '../../shared/matchup/series-rows.ts';
import type { EditionMatch } from './edition.ts';

type Cell = BracketCell<SeriesRow<EditionMatch>, LeagueTableRow>;

/** Le tableau final : une colonne par étape, la grande finale à droite. */
export function FinalBracket({
  columns,
  colors,
}: {
  readonly columns: readonly (readonly Cell[])[];
  readonly colors: readonly TeamWithColor[];
}) {
  return (
    <Block>
      <div className="ev-bracket">
        {columns.map((cells, column) => (
          <div key={column}>
            {cells.map((cell) =>
              cell.kind === 'seeds' ? (
                <Seeds key="seeds" {...cell} />
              ) : (
                <Series key={cell.row.games[0]?.matchId} {...cell} colors={colors} />
              ),
            )}
          </div>
        ))}
      </div>
    </Block>
  );
}

function Seeds({ seeds }: Extract<Cell, { readonly kind: 'seeds' }>) {
  const { t } = useI18n();
  return (
    <div className="ev-bracket-cell">
      <h3>{t('edition.bracket.seeds')}</h3>
      {seeds.map(({ rank, team, permanent }) => (
        <p key={team}>
          <NamedTeam team={team} permanent={permanent} className="ev-bracket-team" />
          <b>{t('edition.bracket.seed', { n: rank })}</b>
        </p>
      ))}
    </div>
  );
}

function Series({
  row: { round, bestOf, score },
  colors,
}: Extract<Cell, { readonly kind: 'series' }> & {
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  if (round === null) return null;
  return (
    <div className={`ev-bracket-cell${round === 'grandFinal' ? ' ev-bracket-final' : ''}`}>
      <h3>
        {t(`series.round.${round}`)}
        {bestOf !== null && ` · ${t('series.bestOf', { n: bestOf })}`}
      </h3>
      {score.teams.map((team, side) => (
        <p key={team} className={score.winner === side ? 'win' : undefined}>
          <NamedTeam
            team={team}
            permanent={permanentTeam(colors, team)}
            className="ev-bracket-team"
          />
          {score.winner === side && <span className="sr-only">{t('matchup.isWinner')}</span>}
          <b>{score.wins[side]}</b>
        </p>
      ))}
    </div>
  );
}
