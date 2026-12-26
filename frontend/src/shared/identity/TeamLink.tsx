import type { ReactNode } from 'react';
import { Link, useMatch } from 'react-router-dom';
import './identity.css';

/**
 * Le nom ou le tag d'une équipe. Une équipe permanente mène à sa page, sauf quand on y est
 * déjà ; une équipe d'un soir n'a pas de page et reste du texte.
 */
export function TeamLink({
  teamId,
  className = 'ak-team-link',
  children,
}: {
  /** Absent pour une équipe d'un soir. */
  readonly teamId: string | undefined;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const shownTeamId = useMatch('/team/:id')?.params.id;
  if (teamId === undefined || teamId === shownTeamId) {
    return <span className={className}>{children}</span>;
  }
  return (
    <Link className={className} to={`/team/${teamId}`}>
      {children}
    </Link>
  );
}
