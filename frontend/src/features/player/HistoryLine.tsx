import { computeTotals, exactKda, type MatchResult } from '@arrakis/backend/domain';
import { useId, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { toMinutes } from '../../shared/duration.ts';
import { useI18n, useOneDecimal, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { GameSides } from '../../shared/matchup/GameSides.tsx';
import { seriesPlace } from '../../shared/matchup/series-place.ts';
import { nameSides, type HistoryGame, type HistorySeries, type OpenedGame } from './history.ts';

/** Un K/D/A s'affiche en vert à partir du premier, en rouge sous le second. */
const GOOD_KDA = 5;
const POOR_KDA = 2.5;

/** Une série de l'historique ; ouverte, ses manches, ou les dix joueurs d'un match simple. */
export function HistoryLine({
  series,
  playerId,
}: {
  readonly series: HistorySeries;
  readonly playerId: string;
}) {
  const { t, language } = useI18n();
  const plural = usePluralForm();
  const { games, score, opponent, editionId, editionName, editionType, isSingle } = series;
  const [first] = games;
  if (first === undefined) return null;

  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${series.editionDate}T00:00:00Z`));
  const against = t('history.against', { team: opponent });
  const about = [
    !isSingle && series.bestOf !== null && t('series.bestOf', { n: series.bestOf }),
    seriesPlace(t, editionType, series),
    `${editionName}, ${date}`,
    isSingle && t('history.with', { team: series.team }),
  ];

  return (
    <Line
      id={series.id}
      result={series.result}
      champions={[...new Set(games.map((game) => game.champion))].slice(0, 2)}
      title={isSingle ? against : `${String(score[0])} – ${String(score[1])} ${against}`}
      about={about.filter((part) => part !== false && part !== null).join(' · ')}
      middle={
        isSingle ? (
          first.champion
        ) : (
          <span className="pp-history-results" aria-hidden="true">
            {games.map(({ matchId, result }) => (
              <span key={matchId} className={`pp-history-${result}`}>
                {t(result === 'win' ? 'edition.col.wins' : 'edition.col.losses')}
              </span>
            ))}
          </span>
        )
      }
      games={games}
      length={
        isSingle
          ? minutes(first)
          : t(`history.seriesGames.${plural(games.length)}`, { n: games.length })
      }
    >
      {isSingle ? (
        <Opened game={first} playerId={playerId} />
      ) : (
        games.map((game) => (
          <Line
            key={game.matchId}
            id={`${series.id}/${game.matchId}`}
            result={game.result}
            champions={[game.champion]}
            title={t('series.game', { n: game.number })}
            about={game.champion}
            middle={<span aria-hidden="true">{game.champion}</span>}
            games={[game]}
            length={minutes(game)}
          >
            <Opened game={game} playerId={playerId} />
          </Line>
        ))
      )}
      <p className="pp-history-link">
        <Link to={`/event/${editionId}?match=${series.id}`}>
          {t(isSingle ? 'history.toMatch' : 'history.toSeries', { name: editionName })}
        </Link>
      </p>
    </Line>
  );

  function minutes({ durationSeconds }: HistoryGame) {
    return t('series.minutes', { n: toMinutes(durationSeconds) });
  }
}

/** Une ligne qui s'ouvre, pour une série comme pour une manche. Toute la ligne est le bouton. */
function Line({
  id,
  result,
  champions,
  title,
  about,
  middle,
  games,
  length,
  children,
}: {
  readonly id: string;
  readonly result: MatchResult | null;
  readonly champions: readonly string[];
  readonly title: string;
  readonly about: string;
  readonly middle: ReactNode;
  /** Celles dont la ligne donne le K/D/A. */
  readonly games: readonly HistoryGame[];
  readonly length: string;
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  const oneDecimal = useOneDecimal();
  const { isOpen, toggle } = useOpenLine(id);
  const panelId = useId();
  const { kills, deaths, assists, kda } = computeTotals(games);
  const tone = result ?? 'unfinished';
  return (
    <div className={`pp-history-line pp-history-line--${tone}`}>
      <button type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={toggle}>
        <span className="pp-history-result">
          {t(
            result === null ? 'history.unfinished' : result === 'win' ? 'match.win' : 'match.loss',
          )}
        </span>{' '}
        <span className="pp-history-champions">
          {champions.map((champion) => (
            <ChampionIcon key={champion} champion={champion} decorative={champions.length === 1} />
          ))}
        </span>{' '}
        <span className="pp-history-what">
          <strong>{title}</strong> <span>{about}</span>
        </span>{' '}
        <span className="pp-history-middle">{middle}</span>{' '}
        <span className="pp-history-kda">
          <strong>
            {kills} / {deaths} / {assists}
          </strong>{' '}
          <span className={kda >= GOOD_KDA ? 'pp-up' : kda < POOR_KDA ? 'pp-down' : undefined}>
            {oneDecimal(exactKda({ kills, deaths, assists }))} {t('series.col.ratio')}
          </span>
        </span>{' '}
        <span className="pp-history-length">{length}</span>
      </button>
      <div id={panelId} className="pp-history-panel" hidden={!isOpen}>
        {isOpen && children}
      </div>
    </div>
  );
}

/**
 * Les lignes ouvertes vivent dans l'étape de l'historique du navigateur, pas dans l'adresse : au
 * Retour, la page a la même hauteur qu'au départ, et la position se retrouve.
 */
function useOpenLine(id: string) {
  const location = useLocation() as Location<{ readonly openLines?: readonly string[] } | null>;
  const navigate = useNavigate();
  const openLines = location.state?.openLines ?? [];
  const isOpen = openLines.includes(id);
  const toggle = () => {
    const next = isOpen ? openLines.filter((other) => other !== id) : [...openLines, id];
    void navigate(location, { replace: true, state: { ...location.state, openLines: next } });
  };
  return { isOpen, toggle };
}

const loadGame = (source: DataSource, game: HistoryGame): Promise<OpenedGame | null> =>
  source.loadHistoryGame(game);

/** Les dix joueurs d'une partie, lus à son ouverture. */
function Opened({ game, playerId }: { readonly game: HistoryGame; readonly playerId: string }) {
  const { t } = useI18n();
  const loaded = useLoaded(loadGame, game);
  return (
    <LoadArea
      status={loaded.status}
      error={t('history.game.error')}
      onRetry={loaded.retry}
      loading={<EmptyBlock size="small" />}
      part
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <p className="pp-message">{t('history.game.gone')}</p>
        ) : (
          <GameSides
            game={nameSides(loaded.data.players, game)}
            tierOf={(id) => loaded.data?.tiers.get(id) ?? null}
            highlighted={playerId}
          />
        ))}
    </LoadArea>
  );
}
