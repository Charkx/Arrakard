import { computeTotals } from '@arrakis/backend/domain';
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { BADGE_SHAPES } from '../../shared/identity/badge-shapes.tsx';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { wonBadgesOf } from '../../shared/identity/won-badges.ts';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { SmallCard } from '../../shared/player-cards/CardTile.tsx';
import { shownCardDetails } from '../../shared/player-cards/shown-card-details.ts';
import type { PlayerCustomization } from './customization.ts';
import { profileIn, teamOf, toldIn, type PlayerPageData, type PlayerSeason } from './player.ts';
import { useSeasonSearch } from './SeasonLinks.tsx';

/** La taille de la carte sur la maquette : 128 px de large. */
const CARD_SCALE = 0.4;

/** « Ses saisons », de la première à la dernière : chacune mène à sa page. */
export function SeasonTiles({
  player,
  customization,
}: {
  readonly player: PlayerPageData;
  /** Ses choix d'aujourd'hui, avec ceux qu'il vient d'enregistrer. */
  readonly customization: PlayerCustomization | undefined;
}) {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <section className="pp-seasons-played" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>{t('profile.seasons')}</span>
      </SectionTitle>
      <ul>
        {player.seasons.toReversed().map((season) => (
          <SeasonTile
            key={season.seasonId}
            player={player}
            season={season}
            customization={customization}
          />
        ))}
      </ul>
    </section>
  );
}

function SeasonTile({
  player,
  season,
  customization,
}: {
  readonly player: PlayerPageData;
  readonly season: PlayerSeason;
  readonly customization: PlayerCustomization | undefined;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const searchOf = useSeasonSearch();
  const { seasonId, name, rating, ranking } = season;
  const profile = profileIn(player, season);
  const { playerId, nickname } = profile;
  const team = teamOf(profile);
  const { games, titles } = toldIn(player, season);
  const { wins } = computeTotals(games);
  const position = ranking?.position;
  return (
    <li className="ak-block pp-season">
      <SmallCard
        player={{ playerId, nickname, role: rating.role }}
        card={rating}
        team={team}
        season={name}
        details={shownCardDetails({
          seasonId,
          isCurrent: seasonId === player.profile.seasonId,
          champions: rating.topChampions,
          badges: wonBadgesOf(player),
          customization,
        })}
        scale={CARD_SCALE}
      />
      <div>
        <h3>
          <Link to={{ search: searchOf(seasonId) }}>{name}</Link>
        </h3>
        <p className="pp-season-team">
          {team === null ? (
            t('profile.crew.none')
          ) : (
            <>
              <TeamCrest
                teamTag={team.tag}
                color={team.color ?? undefined}
                teamId={team.id ?? undefined}
              />
              {team.name}
            </>
          )}
        </p>
        {games.length > 0 && (
          <p>
            {t(`history.games.${plural(games.length)}`, { n: games.length })},{' '}
            {t(`profile.story.wins.${plural(wins)}`, { n: wins })}
          </p>
        )}
        {position && (
          <p>
            {t(position.rank === 1 ? 'profile.season.first' : 'profile.season.rank', {
              rank: position.rank,
              n: position.rankedCount,
            })}
          </p>
        )}
        {titles.map((title) => (
          <p key={title.editionId} className="pp-season-title">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {BADGE_SHAPES.champion}
            </svg>
            <span className="sr-only">{t('profile.season.title')} </span>
            {title.name}
          </p>
        ))}
      </div>
    </li>
  );
}
