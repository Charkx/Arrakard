import type { ReactNode } from 'react';
import './identity.css';

/**
 * Le pseudo d'un joueur : coupé par une ellipse quand la place manque, mais
 * toujours écrit en entier dans la page — donc lu en entier par un lecteur
 * d'écran et montré en entier au survol (`title`). Au clavier, le focus du lien
 * qu'il porte le déplie. `children` permet d'en faire ce lien.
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
