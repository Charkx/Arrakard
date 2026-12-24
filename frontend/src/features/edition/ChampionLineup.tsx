import { Link } from 'react-router-dom';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { initialsOf } from '../../shared/identity/initials.ts';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { RatedEditionTeam, SeasonCard, TeamPlayer } from './edition.ts';
import { PlayerTile } from './PlayerTile.tsx';

/** 147 × 245, la taille de la maquette. */
const CARD_SCALE = 0.46;

/**
 * L'équipe championne (glossaire) : une carte par rôle, avec la note de la saison
 * de l'édition. Un joueur sans note dans cette saison garde sa place, sans carte.
 */
export function ChampionLineup({
  lineup: { team, players },
  isRoster,
  cardsUnread,
}: {
  readonly lineup: RatedEditionTeam;
  /** Une équipe de ligue ou de tournoi : ses cartes portent son tag. */
  readonly isRoster: boolean;
  /** La lecture des cartes a échoué : on ne sait pas qui a une note. */
  readonly cardsUnread: boolean;
}) {
  const { t } = useI18n();
  const title = t('edition.championLineup', { team });
  const isRated = players.some((player) => player.card !== null);
  return (
    <section className="ev-champion-lineup" aria-label={title}>
      <SectionTitle>{title}</SectionTitle>
      {cardsUnread && <p className="ev-note">{t('edition.cards.error')}</p>}
      <ul className={isRated ? 'ev-champion-cards' : 'ev-tiles'}>
        {players.map(({ card, ...player }) =>
          card === null ? (
            <PlayerTile
              key={player.playerId}
              playerId={player.playerId}
              nickname={player.nickname}
              detail={t(`lb.role.${player.role}`)}
              rating={null}
              tier={null}
            />
          ) : (
            <ChampionCard
              key={player.playerId}
              player={player}
              card={card}
              teamTag={isRoster ? crestTagOf(team) : card.teamTag}
            />
          ),
        )}
      </ul>
    </section>
  );
}

function ChampionCard({
  player: { playerId, nickname, role },
  card,
  teamTag,
}: {
  readonly player: Omit<TeamPlayer, 'card'>;
  readonly card: SeasonCard;
  readonly teamTag: string | null;
}) {
  const { t } = useI18n();
  return (
    <li>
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
    </li>
  );
}
