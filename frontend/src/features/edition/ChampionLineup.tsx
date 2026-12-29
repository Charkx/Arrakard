import { useI18n } from '../../shared/i18n/i18n.tsx';
import { cardTeam } from '../../shared/identity/team-colors.ts';
import { CardTile } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import type { EditionPageData, RatedEditionTeam } from './edition.ts';
import { useEditionCardDetails, type EditionSeason } from './use-edition-card-details.ts';

/**
 * L'équipe championne (glossaire) : une carte par rôle, avec la note de la saison
 * de l'édition. Un joueur sans note dans cette saison garde sa place, sans carte.
 */
export function ChampionLineup({
  lineup: { team, players },
  isRoster,
  cardsUnread,
  season,
  teamColors,
}: Pick<EditionPageData, 'teamColors'> & {
  readonly season: EditionSeason;
  readonly lineup: RatedEditionTeam;
  /** Une équipe de ligue ou de tournoi : ses cartes portent son écu et son nom. */
  readonly isRoster: boolean;
  /** La lecture des cartes a échoué : on ne sait pas qui a une note. */
  readonly cardsUnread: boolean;
}) {
  const { t } = useI18n();
  const title = t('edition.championLineup', { team });
  const isRated = players.some((player) => player.card !== null);
  const detailsOf = useEditionCardDetails(
    season,
    players.filter((player) => player.card !== null).map((player) => player.playerId),
  );
  return (
    <section className="ev-champion-lineup" aria-label={title}>
      <SectionTitle>{title}</SectionTitle>
      {cardsUnread && <p className="ev-note">{t('edition.cards.error')}</p>}
      <ul className={isRated ? 'ak-card-row' : 'ak-tiles'}>
        {players.map(({ card, ...player }) =>
          card === null ? (
            <PlayerTile
              key={player.playerId}
              playerId={player.playerId}
              nickname={player.nickname}
              detail={t(`lb.role.${player.role}`)}
              role={player.role}
              rating={null}
              tier={null}
            />
          ) : (
            <CardTile
              key={player.playerId}
              player={player}
              card={card}
              team={cardTeam(teamColors, isRoster ? team : card.teamTag)}
              season={season.seasonName}
              details={detailsOf(player.playerId)}
            />
          ),
        )}
      </ul>
    </section>
  );
}
