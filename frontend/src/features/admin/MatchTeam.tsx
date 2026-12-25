import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';

/** Une équipe d'un match : son écu, et son nom quand l'écu ne le dit pas en entier. */
export function MatchTeam({
  name,
  tag = crestTagOf(name),
}: {
  readonly name: string;
  /** Le tag d'une équipe permanente ; sans lui, l'écu l'abrège du nom. */
  readonly tag?: string;
}) {
  if (tag === name) return <TeamCrest teamTag={tag} />;
  return (
    <span className="admin-draft-team">
      <span aria-hidden="true">
        <TeamCrest teamTag={tag} />
      </span>
      <span className="admin-draft-name">{name}</span>
    </span>
  );
}
