import type { HeadToHead } from '@arrakis/backend/domain';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import { Sentence } from './Sentence.tsx';

/** Les confrontations des deux équipes (glossaire), de la plus récente à la plus ancienne. */
export function PastMatchups({
  headToHead: { neverMet, wins, matchups },
  teams,
  unread,
}: {
  readonly headToHead: HeadToHead;
  readonly teams: readonly [TeamWithColor, TeamWithColor];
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
          <ol className="cs-matchups">
            {matchups.map((matchup, i) => {
              const when = matchup.isFinal
                ? t('edition.final')
                : matchup.matchday !== null && t('edition.matchday', { n: matchup.matchday });
              return (
                <li key={i}>
                  <MatchupTeams score={{ ...matchup, teams: [a.name, b.name] }} colors={teams} />
                  <MatchupNote
                    about={[matchup.editionName, when].filter(Boolean).join(' · ')}
                    games={[]}
                  />
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
