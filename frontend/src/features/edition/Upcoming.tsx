import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Fold } from '../../shared/layout/Fold.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import type { ScheduledMatch } from '../../shared/scheduled-matches.ts';

/** Combien d'affiches se voient d'abord. */
const SHOWN_MATCHES = 3;

/** Les matchs à venir d'une ligue (glossaire) ; les plus lointains se déplient. */
export function Upcoming({
  matches,
  streamed,
  colors,
}: {
  /** Dans l'ordre (`comingMatches`). */
  readonly matches: readonly ScheduledMatch[];
  readonly streamed: boolean;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const others = matches.slice(SHOWN_MATCHES);
  const list = (shown: readonly ScheduledMatch[]) => (
    <ol className="ak-series-list ev-scheduled">
      {shown.map((match) => (
        <li key={match.scheduledMatchId}>
          <ScheduledMatchup match={match} streamed={streamed} colors={colors} />
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <ModuleTitle level={2}>{t('edition.upcoming')}</ModuleTitle>
      {list(matches.slice(0, SHOWN_MATCHES))}
      {others.length > 0 && (
        <Fold summary={t(`edition.upcoming.others.${form(others.length)}`, { n: others.length })}>
          {list(others)}
        </Fold>
      )}
    </>
  );
}
