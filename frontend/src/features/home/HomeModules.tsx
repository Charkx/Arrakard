import { LEADERBOARD_MIN_GAMES } from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { NamedTeam } from '../../shared/identity/NamedTeam.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';
import { leagueTable } from '../../shared/league-table.ts';
import { communityFigures, seasonRecords, type HomeData, type SeasonRecord } from './home.ts';

/** Combien d'équipes montre le module de la ligue (maquette : `hub`). */
const SHOWN_TEAMS = 4;

/** La ligne de modules sous le récap : records, ligue et communauté. */
export function HomeModules({
  data: {
    players,
    playedEditions,
    mostEventMvps,
    league,
    scheduledMatches,
    seasonUnread,
    leagueUnread,
  },
  today,
}: {
  readonly data: HomeData;
  readonly today: string;
}) {
  if (seasonUnread && leagueUnread) return null;
  return (
    <div className="home-modules">
      {!seasonUnread && <Records records={seasonRecords(players, mostEventMvps)} />}
      {!leagueUnread && <League league={league} scheduled={scheduledMatches} today={today} />}
      {!seasonUnread && <Community {...communityFigures(players, playedEditions)} />}
    </div>
  );
}

function Module({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="home-module" aria-label={title}>
      <Block>
        <ModuleTitle level={2}>{title}</ModuleTitle>
        {children}
      </Block>
    </section>
  );
}

function Records({ records }: { readonly records: readonly SeasonRecord[] }) {
  const { t, language } = useI18n();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  const write = ({ kind, value }: SeasonRecord): string => {
    if (kind === 'winrate') {
      return new Intl.NumberFormat(locale, { style: 'percent' }).format(value / 100);
    }
    if (kind === 'kda') {
      return new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value);
    }
    return kind === 'rise' ? `+${String(value)}` : String(value);
  };

  return (
    <Module title={t('home.records')}>
      {records.length === 0 ? (
        <p className="home-module-empty">{t('home.records.empty', { n: LEADERBOARD_MIN_GAMES })}</p>
      ) : (
        <ul className="home-module-list">
          {records.map((record) => (
            <li key={record.kind}>
              <div className="home-module-name">
                <span className="home-module-note">{t(`home.records.${record.kind}`)}</span>
                {record.playerId === null ? (
                  <strong>{record.nickname}</strong>
                ) : (
                  <Link to={`/player/${record.playerId}`}>{record.nickname}</Link>
                )}
              </div>
              <span className="home-module-figure">{write(record)}</span>
            </li>
          ))}
        </ul>
      )}
    </Module>
  );
}

function League({
  league,
  scheduled,
  today,
}: {
  readonly league: HomeData['league'];
  /** Ceux de toutes les ligues. */
  readonly scheduled: HomeData['scheduledMatches'];
  readonly today: string;
}) {
  const { t } = useI18n();
  if (league === null) {
    return (
      <Module title={t('home.league')}>
        <p className="home-module-empty">{t('home.league.empty')}</p>
      </Module>
    );
  }
  const { editionId } = league.edition;
  const scheduledMatches = scheduled.filter((match) => match.editionId === editionId);
  const rows = leagueTable({ ...league, scheduledMatches }, today).slice(0, SHOWN_TEAMS);
  return (
    <Module title={t(`edition.type.${league.edition.type}`)}>
      {rows.length === 0 ? (
        <p className="home-module-empty">{t('home.league.noTeam')}</p>
      ) : (
        <ul className="home-module-list">
          {rows.map(({ rank, team, wins, losses, permanent }) => (
            <li key={team}>
              <span className="home-module-rank">{rank}</span>
              <NamedTeam team={team} permanent={permanent} className="home-module-name" />
              <span className="home-module-score">
                <span aria-hidden="true">{`${String(wins)}–${String(losses)}`}</span>
                <span className="sr-only">{t('home.league.winsLosses', { wins, losses })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link className="home-module-more" to={`/event/${editionId}`}>
        {t('home.league.all')} <span aria-hidden="true">→</span>
      </Link>
    </Module>
  );
}

function Community({ players, editions, matches, tiers }: ReturnType<typeof communityFigures>) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const figures = { players, editions, matches };
  if (players === 0 && editions === 0) {
    return (
      <Module title={t('home.community')}>
        <p className="home-module-empty">{t('home.community.empty')}</p>
      </Module>
    );
  }
  return (
    <Module title={t('home.community')}>
      <ul className="home-community">
        {(['players', 'editions', 'matches'] as const).map((name) => (
          <li key={name}>
            <span className="home-module-figure">{figures[name]}</span>{' '}
            <span className="home-module-note">
              {t(`home.community.${name}.${plural(figures[name])}`)}
            </span>
          </li>
        ))}
      </ul>
      {tiers.length > 0 && (
        <>
          {/* La liste dessous dit la même chose en texte. */}
          <div className="home-tier-bar" aria-hidden="true">
            {tiers.map(({ tier, count }) => (
              <span key={tier} className={`ak-tier--${tier}`} style={{ flexGrow: count }} />
            ))}
          </div>
          <ul className="home-tiers" aria-label={t('home.community.tiers')}>
            {tiers.map(({ tier, count }) => (
              <li key={tier}>
                <TierLabel tier={tier} /> {count}
              </li>
            ))}
          </ul>
        </>
      )}
    </Module>
  );
}
