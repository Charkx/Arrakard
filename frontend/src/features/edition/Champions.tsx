import { computeTotals, exactKda } from '@arrakis/backend/domain';
import { useCardDetailsIn } from '../../data/use-card-details-in.ts';
import { useI18n, useOneDecimal } from '../../shared/i18n/i18n.tsx';
import { NamedTeam } from '../../shared/identity/NamedTeam.tsx';
import { PlayerLink } from '../../shared/identity/PlayerLink.tsx';
import { profileCheck } from '../../shared/identity/profile-check.ts';
import { cardTeam, permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { CardLink, SmallCard } from '../../shared/player-cards/CardTile.tsx';
import { PlayerTile } from '../../shared/player-cards/PlayerTile.tsx';
import { performancesOf, type EditionPageData, type RatedEditionTeam } from './edition.ts';

/**
 * L'équipe championne et le MVP, au bas de la bannière. Sans finale, il n'y a pas d'équipe
 * championne : le MVP reste seul.
 */
export function Champions({
  data,
  lineup,
  colors,
}: {
  readonly data: EditionPageData;
  readonly lineup: RatedEditionTeam | null;
  /** Les équipes permanentes, vide si l'édition se joue en équipes d'un soir. */
  readonly colors: readonly TeamWithColor[];
}) {
  if (lineup === null && data.edition.eventMvp === null) return null;
  return (
    <div className="ev-champions">
      {lineup && <ChampionLineup data={data} lineup={lineup} colors={colors} />}
      <EventMvp data={data} level={lineup === null ? 2 : 3} />
    </div>
  );
}

/**
 * L'équipe championne (glossaire) : une carte par rôle, avec la note de la saison
 * de l'édition. Un joueur sans note dans cette saison garde sa place, sans carte.
 */
function ChampionLineup({
  data,
  lineup: { team, players },
  colors,
}: {
  readonly data: EditionPageData;
  readonly lineup: RatedEditionTeam;
  readonly colors: readonly TeamWithColor[];
}) {
  const { t } = useI18n();
  const { edition, cards, teamColors, eventMvpId } = data;
  const hasProfile = profileCheck(data);
  const permanent = permanentTeam(colors, team);
  const isRated = players.some((player) => player.card !== null);
  const detailsOf = useCardDetailsIn(
    edition,
    players.filter((player) => player.card !== null).map((player) => player.playerId),
  );
  const isMvp = (playerId: string) => playerId === eventMvpId;
  return (
    <section
      className="ev-lineup"
      aria-label={t('edition.championLineup', { team: permanent?.name ?? team })}
    >
      <h2 className="ak-banner-text">
        <NamedTeam team={team} permanent={permanent} className="ev-lineup-team" />
        <span>, {t('edition.championLineup.title')}</span>
      </h2>
      {/* La lecture des cartes a échoué : on ne sait pas qui a une note. */}
      {cards === null && <p className="ev-note ak-banner-text">{t('edition.cards.error')}</p>}
      <ul className={isRated ? 'ak-lineup' : 'ak-tiles'}>
        {players.map(({ card, ...player }) => {
          const Card = hasProfile(player.playerId) ? CardLink : SmallCard;
          return card === null ? (
            <PlayerTile
              key={player.playerId}
              playerId={hasProfile(player.playerId) ? player.playerId : null}
              nickname={player.nickname}
              detail={[
                t(`lb.role.${player.role}`),
                ...(isMvp(player.playerId) ? [t('edition.mvp')] : []),
              ].join(' · ')}
              role={player.role}
              rating={null}
              tier={null}
            />
          ) : (
            <li key={player.playerId}>
              <Card
                player={player}
                card={card}
                team={cardTeam(teamColors, colors.length > 0 ? team : card.teamTag)}
                season={edition.seasonName}
                details={detailsOf(player.playerId)}
              />
              {isMvp(player.playerId) && <span className="ev-mvp-tag">{t('edition.mvp')}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Le MVP de soirée et ce qu'il a fait dans l'édition ; son nom seul s'il n'y a pas de match. */
function EventMvp({ data, level }: { readonly data: EditionPageData; readonly level: 2 | 3 }) {
  const { t } = useI18n();
  const oneDecimal = useOneDecimal();
  const { matches, eventMvpId } = data;
  const { eventMvp } = data.edition;
  if (eventMvp === null) return null;
  const { games, wins, losses, kills, deaths, assists } = computeTotals(
    matches.flatMap(performancesOf).filter(({ playerId }) => playerId === eventMvpId),
  );
  const perGame = [kills, deaths, assists].map((count) => oneDecimal(count / games)).join(' / ');
  return (
    <div className="ev-mvp ak-banner-text">
      <ModuleTitle level={level}>{t('edition.mvp')}</ModuleTitle>
      <p className="ev-mvp-name">
        {eventMvpId === null ? (
          eventMvp
        ) : (
          <PlayerLink playerId={eventMvpId} nickname={eventMvp} hasProfile={profileCheck(data)} />
        )}
      </p>
      {games > 0 && (
        <dl>
          {[
            [t('edition.mvp.record'), t('edition.record', { wins, losses })],
            [t('series.col.ratio'), oneDecimal(exactKda({ kills, deaths, assists }))],
            [t('edition.figure.perGame'), perGame],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
