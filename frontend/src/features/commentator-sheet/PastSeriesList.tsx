import type { HeadToHead } from '@arrakis/backend/domain';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import { seriesPlace } from '../../shared/matchup/series-place.ts';
import type { SheetTeams } from './commentator-sheet.ts';
import { Sentence } from './Sentence.tsx';

/** Les confrontations des deux équipes (glossaire), de la plus récente à la plus ancienne. */
export function PastSeriesList({
  headToHead: { neverMet, wins, series },
  teams,
  unread,
}: {
  readonly headToHead: HeadToHead;
  readonly teams: SheetTeams;
  readonly unread: boolean;
}) {
  const { t } = useI18n();
  const [a, b] = teams;
  return (
    <section aria-label={t('sheet.headToHead')} className="cs-part">
      <ModuleTitle>{t('sheet.headToHead')}</ModuleTitle>
      {unread || neverMet ? (
        <p className="cs-note">
          {t(unread ? 'sheet.headToHead.unread' : 'sheet.headToHead.never')}
        </p>
      ) : (
        <>
          <p className="cs-note">
            <Sentence
              text={t('sheet.headToHead.wins', {
                teamA: a.name,
                winsA: wins[0],
                teamB: b.name,
                winsB: wins[1],
              })}
            />
          </p>
          <ol className="cs-series">
            {series.map((one, i) => {
              const about = [
                one.editionName,
                seriesPlace(t, one.editionType, one),
                one.winner === null && t('history.unfinished'),
              ];
              return (
                <li key={i}>
                  <MatchupTeams score={{ ...one, teams: [a.name, b.name] }} colors={teams} />
                  <MatchupNote about={about.filter(Boolean).join(' · ')} games={[]} />
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
