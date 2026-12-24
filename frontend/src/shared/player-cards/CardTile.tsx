import type { Role, Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { PlayerCard } from '../components/PlayerCard.tsx';
import { useI18n } from '../i18n/i18n.tsx';
import { initialsOf } from '../identity/initials.ts';
import './player-cards.css';

/** Ce que la carte montre d'une saison. */
export interface ShownCard {
  readonly rating: number;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly games: number;
  readonly editionsPlayed: number;
}

/** 147 × 245, la taille de la maquette. */
const CARD_SCALE = 0.46;

interface LinkedCard {
  readonly player: { readonly playerId: string; readonly nickname: string; readonly role: Role };
  readonly card: ShownCard;
  readonly teamTag: string | null;
}

/** La carte d'un joueur dans une rangée : elle mène à son profil. */
export function CardTile(props: LinkedCard) {
  return (
    <li>
      <CardLink {...props} />
    </li>
  );
}

/** La carte d'un joueur en petit : elle mène à son profil. */
export function CardLink({ player: { playerId, nickname, role }, card, teamTag }: LinkedCard) {
  const { t } = useI18n();
  return (
    <Link
      className="ak-card-link"
      to={`/player/${playerId}`}
      aria-label={t('lb.openProfile', { name: nickname })}
      // Au clavier, le navigateur laisse coupée une carte à demi visible.
      onFocus={({ currentTarget }) => {
        currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
    >
      <PlayerCard
        nickname={nickname}
        initials={initialsOf(nickname)}
        rating={card.rating}
        tier={card.tier}
        teamTag={teamTag}
        role={role}
        impact={card.impact}
        consistency={card.consistency}
        clutch={card.clutch}
        games={card.games}
        editionsPlayed={card.editionsPlayed}
        scale={CARD_SCALE}
      />
    </Link>
  );
}
