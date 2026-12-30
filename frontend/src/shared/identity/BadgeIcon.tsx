import { badgeRarity, type BadgeKind } from '@arrakis/backend/domain';
import { BADGE_SHAPES } from './badge-shapes.tsx';
import './identity.css';

/**
 * L'icône d'un badge, dans un hexagone à la couleur de sa rareté ; en gris s'il reste à gagner.
 * Un décor : le nom du badge est toujours écrit à côté, à l'écran ou pour un lecteur d'écran.
 */
export function BadgeIcon({
  kind,
  missing = false,
}: {
  readonly kind: BadgeKind;
  readonly missing?: boolean;
}) {
  return (
    <span
      className={`ak-badge ak-badge--${missing ? 'missing' : badgeRarity(kind)}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100">
        <polygon points="50,2.5 95,26.75 95,73.25 50,97.5 5,73.25 5,26.75" />
      </svg>
      <svg className="ak-badge-shape" viewBox="0 0 24 24">
        {BADGE_SHAPES[kind]}
      </svg>
    </span>
  );
}
