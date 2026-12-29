import type { Role } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n.tsx';

/**
 * Une forme par rôle, dessinée pour le site : la voie sur la carte du jeu, trois griffes pour la
 * jungle, une croix de soin pour le support. Ce ne sont pas les icônes de Riot (ADR 0075). Traits
 * épais et peu de détails : elles se lisent à 14 px.
 */
const SHAPES: Readonly<Record<Role, ReactNode>> = {
  TOP: (
    <>
      <path d="M4 20V4h16" />
      <path d="M14 14h4v4h-4z" />
    </>
  ),
  JGL: <path d="M12 2v20M4 5c3 4 4 8 4 13M20 5c-3 4-4 8-4 13" />,
  MID: <path d="M4 20 20 4M4 11V4h7M20 13v7h-7" />,
  ADC: (
    <>
      <path d="M20 4v16H4" />
      <path d="M6 6h4v4H6z" />
    </>
  ),
  SUP: <path d="M12 3v18M3 12h18" strokeWidth="6" />,
};

/** L'icône d'un rôle, de la couleur du texte voisin ; son nom est lu par un lecteur d'écran. */
export function RoleIcon({ role }: { readonly role: Role }) {
  const { t } = useI18n();
  return (
    <svg
      className="ak-role-icon"
      viewBox="0 0 24 24"
      role="img"
      aria-label={t(`lb.role.${role}`)}
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
    >
      {SHAPES[role]}
    </svg>
  );
}
