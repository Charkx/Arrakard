import { useI18n } from '../i18n/i18n.tsx';
import type { TeamWithColor } from '../identity/team-colors.ts';
import { useKickoffText, type ScheduledMatch } from '../scheduled-matches.ts';
import { MatchupSide } from './MatchupTeams.tsx';
import './matchup.css';

/** L'affiche d'un match à venir : ses deux équipes, puis sa journée, son jour et son heure. */
export function ScheduledMatchup({
  match: { matchday, startsAt, teams },
  streamed,
  colors,
}: {
  readonly match: ScheduledMatch;
  /** Son édition est diffusée. */
  readonly streamed: boolean;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const writeKickoff = useKickoffText();
  const [a, b] = teams.map((team) => ({
    team: team.name,
    tag: team.tag,
    color: colors.find(({ id }) => id === team.id)?.color,
  }));
  return (
    <>
      <span className="ak-matchup-teams">
        {a && <MatchupSide {...a} />}
        <span className="ak-score ak-versus">{t('matchup.versus')}</span>
        {b && <MatchupSide {...b} />}
      </span>
      <span className="ak-matchup-note">
        {t('edition.matchday.short', { n: matchday })} ·{' '}
        <time dateTime={startsAt}>{writeKickoff(startsAt)}</time>
        {streamed && (
          <>
            {' · '}
            <span className="ak-matchup-twitch">Twitch</span>
          </>
        )}
      </span>
    </>
  );
}
