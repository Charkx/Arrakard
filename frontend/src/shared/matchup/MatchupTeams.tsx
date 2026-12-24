import type { MatchupScore } from '@arrakis/backend/domain';
import { useI18n } from '../i18n/i18n.tsx';
import { crestTagOf } from '../identity/crest-tag.ts';
import { permanentTeam, type TeamWithColor } from '../identity/team-colors.ts';
import { TeamCrest } from '../identity/TeamCrest.tsx';
import './matchup.css';

/** Une affiche et son score : les deux équipes de part et d'autre, le vainqueur en avant. */
export function MatchupTeams({
  score,
  colors,
}: {
  readonly score: MatchupScore;
  readonly colors: readonly TeamWithColor[];
}) {
  return (
    <span className="ak-matchup-teams">
      <Team score={score} side={0} colors={colors} />
      <span className="ak-score">
        <b className={score.winner === 0 ? 'win' : undefined}>{score.wins[0]}</b>–
        <b className={score.winner === 1 ? 'win' : undefined}>{score.wins[1]}</b>
      </span>
      <Team score={score} side={1} colors={colors} />
    </span>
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
  const permanent = permanentTeam(colors, team);
  return (
    <span className={`ak-side${won ? ' win' : ''}`}>
      <span className="ak-side-name">
        {team}
        {won && <span className="sr-only"> {t('matchup.isWinner')}</span>}
      </span>
      <span aria-hidden="true">
        <TeamCrest
          teamTag={permanent?.tag ?? crestTagOf(team)}
          color={permanent?.color ?? undefined}
        />
      </span>
    </span>
  );
}
