import type { Role, Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerName } from '../identity/PlayerName.tsx';
import './player-cards.css';

/** Une tuile de joueur : son avatar, son pseudo, une précision, et sa note s'il en a une. */
export function PlayerTile({
  playerId,
  nickname,
  detail,
  rating,
  tier,
  playedRole,
}: {
  /** Null pour un inscrit sans carte ou un joueur archivé : son nom ne mène nulle part. */
  readonly playerId: string | null;
  readonly nickname: string;
  /** Absente quand on ne sait que son nom. */
  readonly detail?: string;
  readonly rating: number | null;
  readonly tier: Tier | null;
  /** Son rôle, en icône ; absent si on ne le connaît pas. */
  readonly playedRole?: Role | undefined;
}) {
  return (
    <li className={`ak-tile ak-tile--${tier ?? 'unrated'}`}>
      <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={playedRole ?? null} />
      <div className="ak-tile-text">
        <span data-part="name">
          <PlayerName nickname={nickname}>
            {playerId === null ? nickname : <Link to={`/player/${playerId}`}>{nickname}</Link>}
          </PlayerName>
        </span>
        {detail !== undefined && (
          <span data-part="role" className="ak-tile-detail">
            {detail}
          </span>
        )}
      </div>
      {rating !== null && (
        <span data-part="rating" className="ak-tile-rating">
          {rating}
        </span>
      )}
    </li>
  );
}
