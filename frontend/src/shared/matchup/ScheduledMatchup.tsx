import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/i18n.tsx';
import type { TeamWithColor } from '../identity/team-colors.ts';
import {
  forfeitOf,
  useKickoffText,
  type ScheduledMatch,
  type ScheduledTeam,
} from '../scheduled-matches.ts';
import { MatchupSide } from './MatchupTeams.tsx';
import './matchup.css';

/**
 * L'affiche d'un match à venir : ses deux équipes, sa journée, son jour et son heure, puis le
 * lien vers sa fiche de match (cas d'usage V13). Annulé ou perdu par forfait (ADR 0064), il le
 * dit, et n'a plus ni diffusion, ni fiche.
 */
export function ScheduledMatchup({
  match,
  streamed = false,
  colors,
}: {
  readonly match: ScheduledMatch;
  /** Son édition est diffusée. */
  readonly streamed?: boolean;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const writeKickoff = useKickoffText();
  const { editionId, matchday, startsAt, teams, ruling } = match;
  const [a, b] = teams;
  const forfeit = forfeitOf(match);
  const sideOf = ({ id, tag, name }: ScheduledTeam) => ({
    teamId: id,
    team: name,
    tag,
    color: colors.find((team) => team.id === id)?.color,
    won: forfeit?.winner.id === id,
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
        {ruling !== null && ' · '}
        {ruling?.kind === 'cancelled' && (
          <strong className="ak-ruling">{t('matchup.cancelled')}</strong>
        )}
        {forfeit !== null && (
          <strong className="ak-ruling">
            {t('matchup.forfeit', { loser: forfeit.loser.name, winner: forfeit.winner.name })}
          </strong>
        )}
        {ruling === null && streamed && (
          <>
            {' · '}
            <span className="ak-matchup-twitch">Twitch</span>
          </>
        )}
      </span>
      {ruling === null && (
        <Link
          className="ak-matchup-sheet"
          to={`/event/${editionId}/sheet/${a.id}/${b.id}`}
          aria-label={t('matchup.sheet', { a: a.name, b: b.name })}
        >
          {t('sheet.title')}
        </Link>
      )}
    </>
  );
}
