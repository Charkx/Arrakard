import { Link, useLocation } from 'react-router-dom';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { KeyFigures } from '../../shared/layout/KeyFigures.tsx';
import { daysToSeasonEnd, todayInParis } from '../../shared/today.ts';
import {
  seasonCards,
  type RankedPlayer,
  type SeasonPageData,
  type SeasonSummary,
} from './season.ts';

/** Au-delà, les autres joueurs sont comptés : une saison peut en avoir plus de cent. */
const CROWD = 24;

/** Le bandeau pendant la lecture ou après une panne : son titre est déjà à sa place. */
export function EmptyBanner() {
  const { t } = useI18n();
  return (
    <header className="season-banner">
      <p className="season-kicker">{'\u00a0'}</p>
      <h1 className="season-title">{t('nav.seasons')}</h1>
    </header>
  );
}

/** Le bandeau d'une saison : où elle en est, qui y a joué, et les autres saisons. */
export function Banner({
  data: { seasons, players, events },
  season,
  ranked,
}: {
  readonly data: SeasonPageData;
  readonly season: SeasonSummary;
  readonly ranked: readonly RankedPlayer[];
}) {
  const { t } = useI18n();
  return (
    <header className="season-banner">
      <div className="season-banner-body">
        <div>
          <p className="season-kicker">{t(season.closed ? 'season.closed' : 'season.open')}</p>
          <h1 className="season-title">{season.name}</h1>
          <Story season={season} events={events} leader={ranked[0]?.player} />
          <KeyFigures
            figures={[
              { label: t('nav.players'), value: players.length },
              ...(events ? [{ label: t('season.figure.games'), value: events.games }] : []),
            ]}
          />
        </div>
        <Crowd players={players} />
      </div>
      <SeasonLinks seasons={seasons} current={season} />
    </header>
  );
}

function Story({
  season,
  events,
  leader,
}: {
  readonly season: SeasonSummary;
  readonly events: SeasonPageData['events'];
  readonly leader: RankedPlayer['player'] | undefined;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const today = todayInParis();
  const dateText = useDateText(today);
  const { closed, plannedEndDate } = season;
  const willClose = !closed && daysToSeasonEnd(plannedEndDate, today) !== null;
  return (
    <p className="season-story">
      {[
        events &&
          t('season.story.played', {
            events: t(`season.events.${form(events.played)}`, { n: events.played }),
            games: t(`season.review.games.${form(events.games)}`, { n: events.games }),
          }),
        leader &&
          t(closed ? 'season.story.led' : 'season.story.leads', {
            name: leader.nickname,
            rating: leader.rating,
          }),
        // Les notes sont figées, pas l'équipe.
        closed && t('season.story.team'),
        willClose &&
          plannedEndDate !== null &&
          t('season.story.closes', {
            date: dateText(plannedEndDate, { day: 'numeric', month: 'long' }),
          }),
      ]
        .filter(Boolean)
        .join(' ')}
    </p>
  );
}

function Crowd({ players }: Pick<SeasonPageData, 'players'>) {
  const { t } = useI18n();
  const all = seasonCards(players);
  const more = all.length - CROWD;
  return (
    <ul className="season-crowd" aria-label={t('nav.players')}>
      {all.slice(0, CROWD).map(({ playerId, nickname, tier, role, archived }) => {
        const avatar = (
          <PlayerAvatar playerId={playerId} nickname={nickname} tier={tier} role={role} />
        );
        return (
          <li key={playerId} title={nickname}>
            {archived ? (
              <>
                {avatar}
                <span className="sr-only">{nickname}</span>
              </>
            ) : (
              <Link to={`/player/${playerId}`} aria-label={nickname}>
                {avatar}
              </Link>
            )}
          </li>
        );
      })}
      {more > 0 && <li className="season-crowd-more">{t('season.crowd.more', { n: more })}</li>}
    </ul>
  );
}

/** Les saisons, de la plus récente à la plus ancienne. Le rôle et l'affichage choisis restent. */
export function SeasonLinks({
  seasons,
  current,
}: {
  readonly seasons: readonly SeasonSummary[];
  readonly current: SeasonSummary | null;
}) {
  const { t } = useI18n();
  const { search } = useLocation();
  return (
    <nav className="season-links" aria-label={t('nav.seasons')}>
      {seasons.map(({ seasonId, name }) => (
        <Link
          key={seasonId}
          className="ak-tab"
          to={{ pathname: `/seasons/${seasonId}`, search }}
          aria-current={seasonId === current?.seasonId ? 'page' : undefined}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
