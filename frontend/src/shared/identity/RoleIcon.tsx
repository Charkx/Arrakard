import type { Role } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n.tsx';

/**
 * Une forme par rôle, dessinée pour le site : la voie sur la carte du jeu, trois griffes pour la
 * jungle, un bouclier pour le support. Ce ne sont pas les icônes de Riot (ADR 0075).
 */
const SHAPES: Readonly<Record<Role, ReactNode>> = {
  TOP: (
    <>
      <path d="M5 19V5h14" />
      <circle cx="15" cy="15" r="1.5" />
    </>
  ),
  JGL: <path d="M12 3c2 6 2 12 0 18M4 6c4 3 5 6 5 11M20 6c-4 3-5 6-5 11" />,
  MID: <path d="M5 19 19 5M5 10V5h5M19 14v5h-5" />,
  ADC: (
    <>
      <path d="M19 5v14H5" />
      <circle cx="9" cy="9" r="1.5" />
    </>
  ),
  SUP: <path d="m12 4 7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V7z" />,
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
      strokeWidth="3"
      strokeLinejoin="round"
    >
      {SHAPES[role]}
    </svg>
  );
}
