import type { Role, Tier } from '@arrakis/backend/domain';
import { useState } from 'react';
import { initialsOf } from './initials.ts';
import { usePlayerPhoto } from './player-photos.ts';
import { RoleIcon } from './RoleIcon.tsx';
import './identity.css';

/**
 * L'avatar d'un joueur : un hexagone détouré de la couleur de son palier, avec sa photo Discord,
 * ou ses initiales s'il n'en a pas ou si elle ne charge pas (ADR 0075). Sans note, donc sans
 * palier, il reste neutre. Décoratif : son pseudo est toujours écrit à côté. L'icône de son
 * rôle, elle, a un nom.
 */
export function PlayerAvatar({
  playerId,
  nickname,
  tier,
  role = null,
}: {
  /** Null pour qui n'a pas de carte : il n'a pas de photo non plus. */
  readonly playerId: string | null;
  readonly nickname: string;
  readonly tier: Tier | null;
  /** Absent : pas d'icône, parce qu'on ne le connaît pas ou que l'avatar est trop petit (ADR 0072). */
  readonly role?: Role | null;
}) {
  const photo = usePlayerPhoto(playerId);
  /** L'adresse qui n'a pas chargé : une autre photo aura sa chance. */
  const [broken, setBroken] = useState<string | null>(null);
  const avatar = (
    <span className={`ak-avatar ak-avatar--${tier ?? 'unrated'}`} aria-hidden="true">
      {photo === null || photo === broken ? (
        initialsOf(nickname)
      ) : (
        <img
          src={photo}
          alt=""
          width="256"
          height="256"
          loading="lazy"
          decoding="async"
          onError={() => {
            setBroken(photo);
          }}
        />
      )}
    </span>
  );
  if (role === null) return avatar;
  return (
    <span className="ak-face">
      {avatar}
      <span className="ak-face-role">
        <RoleIcon role={role} />
      </span>
    </span>
  );
}
