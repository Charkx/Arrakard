import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';

/** Une équipe d'un match : son écu, et son nom quand l'écu ne le dit pas en entier. */
export function MatchTeam({
  name,
  tag = crestTagOf(name),
  teamId,
  inhouse = false,
}: {
  readonly name: string;
  /** Le tag d'une équipe permanente ; sans lui, l'écu l'abrège du nom. */
  readonly tag?: string | undefined;
  /** L'équipe permanente, quand on la connaît : l'écu montre son logo. */
  readonly teamId?: string | undefined;
  /** Une équipe d'un soir : l'écu montre l'emblème de sa région. */
  readonly inhouse?: boolean;
}) {
  if (tag === name) return <TeamCrest teamTag={tag} teamId={teamId} />;
  return (
    <span className="admin-draft-team">
      <span aria-hidden="true">
        <TeamCrest teamTag={tag} teamId={teamId} name={inhouse ? name : undefined} />
      </span>
      <span className="admin-draft-name">{name}</span>
    </span>
  );
}
