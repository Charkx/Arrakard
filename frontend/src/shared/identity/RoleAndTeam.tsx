import { permanentTeam, type TeamWithColor } from './team-colors.ts';
import { TeamLink } from './TeamLink.tsx';

/** Sous un pseudo : le rôle du joueur, puis le tag de son équipe, qui mène à sa page. */
export function RoleAndTeam({
  role,
  teamTag,
  teamColors,
}: {
  /** Le rôle, déjà écrit dans la langue du site. */
  readonly role: string;
  readonly teamTag: string | null;
  readonly teamColors: readonly TeamWithColor[];
}) {
  if (teamTag === null) return role;
  return (
    <>
      {role} · <TeamLink teamId={permanentTeam(teamColors, teamTag)?.id}>{teamTag}</TeamLink>
    </>
  );
}
