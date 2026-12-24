import { Link } from 'react-router-dom';
import { crestTagOf } from './crest-tag.ts';
import { TeamCrest } from './TeamCrest.tsx';
import type { TeamWithColor } from './team-colors.ts';

/** L'écu et le nom d'une équipe nommée par un match ; un lien si c'est une équipe permanente. */
export function NamedTeam({
  team,
  permanent,
  className,
}: {
  readonly team: string;
  readonly permanent: TeamWithColor | undefined;
  /** La classe du nom. */
  readonly className: string;
}) {
  return (
    <>
      {/* L'écu répète le nom : un lecteur d'écran l'ignore. */}
      <span aria-hidden="true">
        <TeamCrest
          teamTag={permanent?.tag ?? crestTagOf(team)}
          color={permanent?.color ?? undefined}
        />
      </span>
      {permanent ? (
        <Link className={className} to={`/team/${permanent.id}`}>
          {permanent.name}
        </Link>
      ) : (
        <span className={className}>{team}</span>
      )}
    </>
  );
}
