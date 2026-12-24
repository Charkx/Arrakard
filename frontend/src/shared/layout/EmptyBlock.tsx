import './layout.css';

/**
 * Un bloc vide, à la place d'un contenu qui se charge. Sa hauteur est celle, à peu
 * près, de ce qui arrive : la page ne saute pas. Un lecteur d'écran ne le voit pas.
 */
export function EmptyBlock({
  size = 'medium',
}: {
  readonly size?: 'row' | 'small' | 'medium' | 'large' | 'card' | 'banner';
}) {
  return <div className={`ak-block ak-empty-block ak-empty-block--${size}`} aria-hidden="true" />;
}
