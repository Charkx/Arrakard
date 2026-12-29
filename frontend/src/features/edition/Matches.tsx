import type { EditionType } from '@arrakis/backend/domain';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import { seriesRows, type SeriesRow } from '../../shared/matchup/series-rows.ts';
import { leftToPlay, type ScheduledMatch } from '../../shared/scheduled-matches.ts';
import { byMatchday, scheduledByMatchday, type EditionMatch, type SeasonCard } from './edition.ts';
import { SeriesLine, type TierOf } from './SeriesLine.tsx';

/**
 * L'onglet Matchs : une ligne par série. Une ligue les groupe par journée, puis sa phase finale ; ses
 * matchs à venir suivent, à part, même quand leur journée a déjà des matchs joués. Annulés ou
 * perdus par forfait (ADR 0064), ils ne sont plus à venir : ils rejoignent leur journée.
 */
export function Matches({
  matches,
  scheduled,
  streamed,
  type,
  inMatchdays,
  colors,
  cards,
}: {
  readonly matches: readonly EditionMatch[];
  readonly scheduled: readonly ScheduledMatch[];
  readonly streamed: boolean;
  readonly type: EditionType;
  readonly inMatchdays: boolean;
  readonly colors: readonly TeamWithColor[];
  /** Les cartes de la saison de l'édition, pour le palier des joueurs. */
  readonly cards: readonly SeasonCard[] | null;
}) {
  const { t } = useI18n();
  const rows = seriesRows(type, matches, colors);
  const tiers = new Map(cards?.map((card) => [card.playerId, card.tier]));
  const shown = { type, colors, tierOf: (playerId: string) => tiers.get(playerId) ?? null };
  if (!inMatchdays) return <Rows rows={rows} {...shown} />;
  const ruled = scheduled.filter(({ ruling }) => ruling !== null);
  return (
    <div className="ev-matchdays">
      {byMatchday(rows, ruled).map((day) => {
        if (day.matchday === null) return <Rows key="sans-journee" rows={day.rows} {...shown} />;
        const title =
          day.matchday === 'finals'
            ? t('series.finals')
            : t('edition.matchday', { n: day.matchday });
        return (
          <section key={day.matchday} aria-label={title}>
            <SectionTitle>{title}</SectionTitle>
            <Rows rows={day.rows} ruled={day.ruled} {...shown} />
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
  type,
  colors,
  tierOf,
}: {
  readonly rows: readonly SeriesRow<EditionMatch>[];
  readonly ruled?: readonly ScheduledMatch[];
  readonly type: EditionType;
  readonly tierOf: TierOf;
  readonly colors: readonly TeamWithColor[];
}) {
  return (
    <Block>
      <ol className="ev-matches">
        {rows.map((row) => (
          <li key={row.games[0]?.matchId}>
            <SeriesLine row={row} type={type} colors={colors} tierOf={tierOf} />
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
