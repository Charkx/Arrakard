import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import type { TeamWithColor } from '../identity/team-colors.ts';
import { useKickoffText, type ScheduledMatch, type ScheduledTeam } from '../scheduled-matches.ts';
import { MatchupSide } from './MatchupTeams.tsx';
import './matchup.css';

/**
 * L'affiche d'un match à venir : ses deux équipes, sa journée, son jour et son heure, puis le
 * lien vers sa fiche de match (cas d'usage V13).
 */
export function ScheduledMatchup({
  match: { editionId, matchday, startsAt, teams },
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
  const [a, b] = teams;
  const sideOf = ({ id, tag, name }: ScheduledTeam) => ({
    team: name,
    tag,
    color: colors.find((team) => team.id === id)?.color,
  });
  return (
    <>
      <span className="ak-matchup-teams">
        <MatchupSide {...sideOf(a)} />
        <span className="ak-score ak-versus">{t('matchup.versus')}</span>
        <MatchupSide {...sideOf(b)} />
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
      <Link
        className="ak-matchup-sheet"
        to={`/event/${editionId}/sheet/${a.id}/${b.id}`}
        aria-label={t('matchup.sheet', { a: a.name, b: b.name })}
      >
        {t('sheet.title')}
      </Link>
    </>
  );
}
