import type { Tier } from '@arrakis/backend/domain';
import { useI18n } from '../i18n/i18n.tsx';
import './identity.css';

/**
 * Le palier de la charte : son nom en toutes lettres, coloré, précédé d'un
 * losange. Jamais une pastille (HANDOFF § 6). Le seuil qui donne le palier
 * reste au domaine (`tierOf`) : ce composant reçoit un palier déjà calculé.
 */
export function TierLabel({ tier }: { readonly tier: Tier }) {
  const { t } = useI18n();
  return <span className={`ak-tier ak-tier--${tier}`}>{t(`tier.${tier}`)}</span>;
}
