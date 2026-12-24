import type { Tier } from '@arrakis/backend/domain';
import { initialsOf } from './initials.ts';
import './identity.css';

/**
 * L'avatar d'un joueur : un hexagone détouré de la couleur de son palier, avec
 * ses initiales. Sans note, donc sans palier, il reste neutre. Décoratif : son
 * pseudo est toujours écrit à côté.
 */
export function PlayerAvatar({
  nickname,
  tier,
}: {
  readonly nickname: string;
  readonly tier: Tier | null;
}) {
  return (
    <span className={`ak-avatar ak-avatar--${tier ?? 'unrated'}`} aria-hidden="true">
      {initialsOf(nickname)}
    </span>
  );
}
