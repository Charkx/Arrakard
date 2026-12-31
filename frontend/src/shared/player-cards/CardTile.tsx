import type { Role, Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { PlayerCard, type CardDetails } from '../components/PlayerCard.tsx';
import { useI18n } from '../i18n/i18n.tsx';
import { initialsOf } from '../identity/initials.ts';
import type { CardTeam } from '../identity/team-colors.ts';
import './player-cards.css';

/** Ce que la carte montre d'une saison. */
export interface ShownCard {
  readonly rating: number;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly games: number;
}

/** 147 × 245, la taille de la maquette. */
const CARD_SCALE = 0.46;

interface LinkedCard {
  readonly player: { readonly playerId: string; readonly nickname: string; readonly role: Role };
  readonly card: ShownCard;
  /** Null sans équipe. */
  readonly team: CardTeam | null;
  /** Le nom de la saison de la carte ; null si la page ne le connaît pas. */
  readonly season: string | null;
  /** Sa taille ; sans elle, celle d'une rangée. */
  readonly scale?: number | undefined;
  /**
   * Ses champions, son titre et son fond d'aujourd'hui ; dans une saison close, ses seuls champions de la
   * saison. Absents tant qu'ils ne sont pas lus.
   */
  readonly details?: CardDetails | undefined;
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
export function CardLink(props: LinkedCard) {
  const { player } = props;
  const { t } = useI18n();
  return (
    <Link
      className="ak-card-link"
      to={`/player/${player.playerId}`}
      aria-label={t('lb.openProfile', { name: player.nickname })}
      // Au clavier, le navigateur laisse coupée une carte à demi visible.
      onFocus={({ currentTarget }) => {
        currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }}
    >
      <SmallCard {...props} />
    </Link>
  );
}

/** La même, sans lien : celle d'un joueur archivé, qui n'a plus de page. */
export function SmallCard({
  player: { playerId, nickname, role },
  card,
  team,
  season,
  details,
  scale = CARD_SCALE,
}: LinkedCard) {
  return (
    <PlayerCard
      playerId={playerId}
      nickname={nickname}
      initials={initialsOf(nickname)}
      rating={card.rating}
      tier={card.tier}
      team={team}
      season={season}
      role={role}
      impact={card.impact}
      consistency={card.consistency}
      clutch={card.clutch}
      games={card.games}
      {...details}
      scale={scale}
    />
  );
}
