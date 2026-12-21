import type { Tier } from '@arrakis/backend/domain';
import { initialsOf } from './initials.ts';
import './identity.css';

/**
 * L'avatar d'un joueur : un hexagone détouré de la couleur de son palier, avec
 * ses initiales. Décoratif par défaut, car son pseudo est écrit à côté ;
 * `alone` l'annonce lui-même quand il est le seul à nommer le joueur.
 */
export function PlayerAvatar({
  nickname,
  tier,
  alone = false,
}: {
  readonly nickname: string;
  readonly tier: Tier;
  /** L'avatar est seul : il porte alors le pseudo pour un lecteur d'écran. */
  readonly alone?: boolean;
}) {
  return (
    <span
      className={`ak-avatar ak-avatar--${tier}`}
      {...(alone ? { role: 'img', 'aria-label': nickname } : { 'aria-hidden': true })}
    >
      {initialsOf(nickname)}
    </span>
  );
}
