import type { ReactNode } from 'react';
import './identity.css';

/**
 * Le pseudo d'un joueur : coupé par une ellipse quand la place manque, mais
 * toujours écrit en entier dans la page — donc lu en entier par un lecteur
 * d'écran, montré en entier au survol (`title`) et déplié au survol comme au
 * focus du lien qu'il porte. `children` permet d'en faire un lien.
 */
export function PlayerName({
  nickname,
  children,
}: {
  readonly nickname: string;
  readonly children?: ReactNode;
}) {
  return (
    <span className="ak-player-name" title={nickname}>
      {children ?? nickname}
    </span>
  );
}
