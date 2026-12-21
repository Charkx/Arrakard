import type { Tier } from '@arrakis/backend/domain';
import { initialsOf } from './initials.ts';
import './identity.css';

/**
 * L'avatar d'un joueur : un hexagone détouré de la couleur de son palier, avec
 * ses initiales. Décoratif : son pseudo est toujours écrit à côté.
 */
export function PlayerAvatar({
  nickname,
  tier,
}: {
  readonly nickname: string;
  readonly tier: Tier;
}) {
  return (
    <span className={`ak-avatar ak-avatar--${tier}`} aria-hidden="true">
      {initialsOf(nickname)}
    </span>
  );
}
