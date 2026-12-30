import { Link } from 'react-router-dom';

/** Dit si un joueur a une fiche : un joueur archivé ou fusionné n'en a plus. */
export type HasProfile = (playerId: string) => boolean;

/** Le pseudo d'un joueur, qui mène à sa fiche s'il en a une. */
export function PlayerLink({
  playerId,
  nickname,
  hasProfile,
  className,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly hasProfile: HasProfile;
  readonly className?: string;
}) {
  return hasProfile(playerId) ? (
    <Link className={className} to={`/player/${playerId}`}>
      {nickname}
    </Link>
  ) : (
    <span className={className}>{nickname}</span>
  );
}
