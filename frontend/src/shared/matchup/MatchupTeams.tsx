import type { Matchup } from '@arrakis/backend/domain';
import { useI18n } from '../i18n/i18n.tsx';
import { crestTagOf } from '../identity/crest-tag.ts';
import { permanentTeam, type TeamWithColor } from '../identity/team-colors.ts';
import { TeamCrest } from '../identity/TeamCrest.tsx';
import { TeamLink } from '../identity/TeamLink.tsx';
import './matchup.css';

/** Une affiche et son score : les deux équipes de part et d'autre, le vainqueur en avant. */
export function MatchupTeams({
  score,
  colors,
}: {
  readonly score: {
    readonly teams: Matchup;
    readonly wins: readonly [number, number];
    /** Null tant que la série n'est pas gagnée. */
    readonly winner: 0 | 1 | null;
  };
  readonly colors: readonly TeamWithColor[];
}) {
  const sideOf = (side: 0 | 1) => {
    const team = score.teams[side];
    const permanent = permanentTeam(colors, team);
    return {
      teamId: permanent?.id,
      team,
      tag: permanent?.tag ?? crestTagOf(team),
      color: permanent?.color,
      won: score.winner === side,
    };
  };
  return (
    <span className="ak-matchup-teams">
      <MatchupSide {...sideOf(0)} />
      <span className="ak-score">
        <b className={score.winner === 0 ? 'win' : undefined}>{score.wins[0]}</b>–
        <b className={score.winner === 1 ? 'win' : undefined}>{score.wins[1]}</b>
      </span>
      <MatchupSide {...sideOf(1)} />
    </span>
  );
}

/** Une équipe et son écu. L'écu répète le nom : un lecteur d'écran l'ignore. */
export function MatchupSide({
  teamId,
  team,
  tag,
  color,
  won = false,
}: {
  /** Absent pour une équipe d'un soir. */
  readonly teamId: string | undefined;
  /** Le nom affiché. */
  readonly team: string;
  readonly tag: string;
  readonly color: string | null | undefined;
  readonly won?: boolean;
}) {
  const { t } = useI18n();
  return (
    <span className={`ak-side${won ? ' win' : ''}`}>
      <span className="ak-side-name">
        <TeamLink teamId={teamId}>{team}</TeamLink>
        {won && <span className="sr-only"> {t('matchup.isWinner')}</span>}
      </span>
      <span aria-hidden="true">
        <TeamCrest teamTag={tag} color={color ?? undefined} teamId={teamId} name={team} />
      </span>
    </span>
  );
}
