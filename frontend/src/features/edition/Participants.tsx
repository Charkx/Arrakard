import { useCardDetails } from '../../data/use-card-details.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { cardTeam } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { CardTile } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import type { EditionHeader, EditionPageData } from './edition.ts';

/**
 * Un événement externe n'a pas de match : seulement les membres qui y sont allés, en cartes, avec
 * leur note de la saison de l'édition. Sans note dans cette saison, il reste une tuile à leur nom.
 */
export function Participants({
  participants,
  cards,
  seasonName,
  teamColors,
}: Pick<EditionPageData, 'participants' | 'cards' | 'teamColors'> &
  Pick<EditionHeader, 'seasonName'>) {
  const { t } = useI18n();
  const players = participants.map((player) => ({
    ...player,
    card: cards?.find((card) => card.playerId === player.playerId) ?? null,
  }));
  const rated = players.filter((player) => player.card !== null);
  const details = useCardDetails(rated.map((player) => player.playerId));

  return (
    <section aria-label={t('edition.participants')}>
      <SectionTitle>{t('edition.participants')}</SectionTitle>
      {players.length === 0 ? (
        <Block>
          <p className="empty-state">{t('edition.noParticipant')}</p>
        </Block>
      ) : (
        <>
          {cards === null && <p className="ev-note">{t('edition.cards.error')}</p>}
          <ul className={rated.length > 0 ? 'ak-card-row' : 'ak-tiles'}>
            {players.map(({ playerId, nickname, card }) =>
              card === null ? (
                <PlayerTile
                  key={playerId}
                  playerId={playerId}
                  nickname={nickname}
                  rating={null}
                  tier={null}
                />
              ) : (
                <CardTile
                  key={playerId}
                  player={{ playerId, nickname, role: card.role }}
                  card={card}
                  team={cardTeam(teamColors, card.teamTag)}
                  season={seasonName}
                  details={details.get(playerId)}
                />
              ),
            )}
          </ul>
        </>
      )}
    </section>
  );
}
