import type { Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';

/** Une tuile de joueur : son avatar, son pseudo, une précision, et sa note s'il en a une. */
export function PlayerTile({
  playerId,
  nickname,
  detail,
  rating,
  tier,
}: {
  /** Null pour un inscrit sans carte : son nom ne mène nulle part. */
  readonly playerId: string | null;
  readonly nickname: string;
  readonly detail: string;
  readonly rating: number | null;
  readonly tier: Tier | null;
}) {
  return (
    <li className={`ev-tile ev-tile--${tier ?? 'unrated'}`}>
      <PlayerAvatar nickname={nickname} tier={tier} />
      <div className="ev-tile-text">
        <span data-part="name">
          <PlayerName nickname={nickname}>
            {playerId === null ? nickname : <Link to={`/player/${playerId}`}>{nickname}</Link>}
          </PlayerName>
        </span>
        <span data-part="role" className="ev-tile-detail">
          {detail}
        </span>
      </div>
      {rating !== null && (
        <span data-part="rating" className="ev-tile-rating">
          {rating}
        </span>
      )}
    </li>
  );
}
