import { useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { pageOf } from '../../shared/layout/page-of.ts';
import { Pager } from '../../shared/layout/Pager.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { SeriesLine } from '../../shared/matchup/SeriesLine.tsx';
import { teamHistory, type TeamPageData } from './team.ts';

const ALL = 'all';

/** La fin de la page d'une équipe : toutes ses séries, à filtrer par saison. */
export function TeamHistory({
  team,
  hasProfile,
}: {
  readonly team: TeamPageData;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  const section = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  // La saison et la page vivent dans l'adresse : Retour et un lien partagé les gardent (ADR 0019).
  const [params, setParams] = useSearchParams();

  const history = teamHistory(team);
  const seasons = new Map(
    history.flatMap(({ edition: { seasonId, seasonName } }) =>
      seasonId === null ? [] : [[seasonId, seasonName ?? '']],
    ),
  );
  // Une seule saison, et rien hors saison : l'onglet montrerait la même chose que « Tout ».
  const hasTabs = new Set(history.map(({ edition }) => edition.seasonId)).size > 1;
  const asked = params.get('season');
  const selected = hasTabs && asked !== null && seasons.has(asked) ? asked : ALL;
  const kept = history.filter(({ edition }) => selected === ALL || edition.seasonId === selected);
  const { page, count, shown } = pageOf(kept, params.get('page'));

  const show = (season: string, nextPage: number) => {
    setParams(
      {
        ...(season !== ALL && { season }),
        ...(nextPage > 1 && { page: String(nextPage) }),
      },
      { replace: true },
    );
  };

  const lines = (
    <>
      <Block>
        <ol
          ref={list}
          className="ak-series-list"
          aria-label={t('team.history.list', { n: page, count })}
          tabIndex={-1}
        >
          {shown.map(({ edition: { editionId, editionName, editionType, seasonName }, row }) => {
            const matchId = row.games[0]?.matchId ?? '';
            const isSingle = row.bestOf === 1 && row.games.length === 1;
            return (
              <li key={matchId}>
                <SeriesLine
                  row={row}
                  type={editionType}
                  editionName={editionName}
                  colors={team.teamColors}
                  // La page ne connaît que les paliers de la saison active.
                  tierOf={(playerId) =>
                    seasonName === team.seasonName ? (team.tiers.get(playerId) ?? null) : null
                  }
                  hasProfile={hasProfile}
                >
                  <p className="ak-series-link">
                    <Link to={`/event/${editionId}?match=${matchId}`}>
                      {t(isSingle ? 'history.toMatch' : 'history.toSeries', { name: editionName })}
                    </Link>
                  </p>
                </SeriesLine>
              </li>
            );
          })}
        </ol>
      </Block>
      <Pager
        page={page}
        count={count}
        onChange={(next) => {
          show(selected, next);
          // La nouvelle page se lit depuis son début, au clavier aussi.
          list.current?.focus({ preventScroll: true });
          section.current?.scrollIntoView();
        }}
      />
    </>
  );

  return (
    <section ref={section} id="history" className="ak-jump-target" aria-label={t('history.title')}>
      <SectionTitle>{t('history.title')}</SectionTitle>
      {history.length === 0 ? (
        <Block>
          <p className="empty-state">{t('team.noMatch')}</p>
        </Block>
      ) : hasTabs ? (
        <Tabs
          label={t('history.title')}
          tabs={[
            { id: ALL, label: t('history.all') },
            ...[...seasons].map(([id, label]) => ({ id, label })),
          ]}
          selected={selected}
          onSelect={(season) => {
            show(season, 1);
          }}
        >
          {lines}
        </Tabs>
      ) : (
        lines
      )}
    </section>
  );
}
