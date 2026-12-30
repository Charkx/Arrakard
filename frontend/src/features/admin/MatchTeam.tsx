import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';

/** Une équipe d'un match : son écu, et son nom quand l'écu ne le dit pas en entier. */
export function MatchTeam({
  name,
  tag = crestTagOf(name),
  teamId,
}: {
  readonly name: string;
  /** Le tag d'une équipe permanente ; sans lui, l'écu l'abrège du nom. */
  readonly tag?: string;
  /** L'équipe permanente, quand on la connaît : l'écu montre son logo. */
  readonly teamId?: string;
}) {
  if (tag === name) return <TeamCrest teamTag={tag} />;
  return (
    <span className="admin-draft-team">
      <span aria-hidden="true">
        <TeamCrest teamTag={tag} teamId={teamId} name={name} />
      </span>
      <span className="admin-draft-name">{name}</span>
    </span>
  );
}
