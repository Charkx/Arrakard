import { Link } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { crestTagOf } from '../../shared/identity/crest-tag.ts';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { TeamLink } from '../../shared/identity/TeamLink.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { RatedEditionTeam } from './edition.ts';

/** L'onglet Équipes : un bloc par équipe, avec les joueurs qui y ont joué. */
export function Teams({
  teams,
  isInhouse,
  colors,
  cardsUnread,
}: {
  readonly teams: readonly RatedEditionTeam[];
  readonly isInhouse: boolean;
  readonly colors: readonly TeamWithColor[];
  /** La lecture des cartes a échoué : on ne sait pas qui a une note. */
  readonly cardsUnread: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      {isInhouse && <p className="ev-note">{t('edition.teams.night')}</p>}
      {cardsUnread && <p className="ev-note">{t('edition.cards.error')}</p>}
      <div className="ev-teams">
        {teams.map((team) => (
          <TeamBlock key={team.team} team={team} permanent={permanentTeam(colors, team.team)} />
        ))}
      </div>
    </>
  );
}

function TeamBlock({
  team: { team, players },
  permanent,
}: {
  readonly team: RatedEditionTeam;
  /** L'équipe permanente de ce nom ; absente pour une équipe d'un soir. */
  readonly permanent: TeamWithColor | undefined;
}) {
  const { t } = useI18n();
  return (
    <section aria-label={team}>
      <Block>
        <div className="ev-team-head">
          <h2>
            <TeamLink teamId={permanent?.id}>{team}</TeamLink>
          </h2>
          {/* L'écu répète le nom : un lecteur d'écran l'ignore. */}
          <span aria-hidden="true">
            <TeamCrest
              teamTag={crestTagOf(team)}
              color={permanent?.color ?? undefined}
              teamId={permanent?.id}
              name={team}
            />
          </span>
        </div>
        <ul className="ev-team-players">
          {players.map(({ playerId, nickname, role, card }) => (
            <li key={playerId}>
              <span className="ev-team-role">{t(`lb.role.${role}`)}</span>
              <PlayerName nickname={nickname}>
                <Link to={`/player/${playerId}`}>{nickname}</Link>
              </PlayerName>
              {card && (
                <span className={`ev-team-rating ev-team-rating--${card.tier}`}>
                  <span className="sr-only">{t('lb.col.rating')} </span>
                  {card.rating}
                </span>
              )}
            </li>
          ))}
        </ul>
      </Block>
    </section>
  );
}
