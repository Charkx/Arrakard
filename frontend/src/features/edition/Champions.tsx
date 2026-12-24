import { Link } from 'react-router-dom';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { Team } from './edition.ts';
import { PlayerTile } from './PlayerTile.tsx';

/** 147 × 245, la taille de la maquette. */
const CARD_SCALE = 0.46;

/**
 * L'équipe championne (glossaire) : une carte par rôle, avec la note de la saison
 * de l'édition. Un joueur sans note dans cette saison est nommé sans carte.
 */
export function Champions({
  champions: { team, players },
  isRoster,
}: {
  readonly champions: Team;
  /** Une équipe de ligue ou de tournoi : ses cartes portent son tag. */
  readonly isRoster: boolean;
}) {
  const { t } = useI18n();
  const title = t('edition.champions', { team });
  const unrated = players.filter((player) => player.card === null);
  return (
    <section className="ev-champions" aria-label={title}>
      <SectionTitle>{title}</SectionTitle>
      {unrated.length < players.length && (
        <ul className="ev-champion-cards">
          {players.map(
            ({ playerId, nickname, role, card }) =>
              card && (
                <li key={playerId}>
                  <Link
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
                      teamTag={isRoster ? crestTagOf(team) : card.teamTag}
                      role={role}
                      impact={card.impact}
                      consistency={card.consistency}
                      clutch={card.clutch}
                      games={card.games}
                      editionsPlayed={card.editionsPlayed}
                      scale={CARD_SCALE}
                    />
                  </Link>
                </li>
              ),
          )}
        </ul>
      )}
      {unrated.length > 0 && (
        <ul className="ev-tiles">
          {unrated.map(({ playerId, nickname, role }) => (
            <PlayerTile
              key={playerId}
              playerId={playerId}
              nickname={nickname}
              detail={t(`lb.role.${role}`)}
              rating={null}
              tier={null}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
