import { Link } from 'react-router-dom';

/** Le pseudo d'un joueur, qui mène à sa fiche s'il en a une. */
export function PlayerLink({
  playerId,
  nickname,
  hasProfile,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly hasProfile: (playerId: string) => boolean;
}) {
  return hasProfile(playerId) ? <Link to={`/player/${playerId}`}>{nickname}</Link> : nickname;
}
