import type { EditionType } from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';
import { toMinutes } from '../duration.ts';
import { useI18n } from '../i18n/i18n.tsx';
import type { HasProfile } from '../identity/PlayerLink.tsx';
import type { TeamWithColor } from '../identity/team-colors.ts';
import type { ScoredMatch } from '../final-score.ts';
import { useOpenLine } from '../open-line.ts';
import { GameSides, type TenPlayers, type TierOf } from './GameSides.tsx';
import { MatchupNote } from './MatchupNote.tsx';
import { MatchupTeams } from './MatchupTeams.tsx';
import { seriesPlace } from './series-place.ts';
import type { SeriesRow } from './series-rows.ts';
import './series-line.css';

/** Une manche d'une ligne : son score, son MVP, sa durée et ses dix joueurs. */
interface LineGame extends ScoredMatch, TenPlayers {
  readonly matchId: string;
  readonly mvp: string | null;
  readonly durationSeconds: number;
}

/**
 * Une série et son score (maquette : `evenement-serie-ouverte`) ; ouverte, ses manches et les dix
 * joueurs de chacune. Le bouton couvre la ligne sans la contenir, et les équipes passent devant :
 * un lien dans un bouton, ou dans un `<summary>`, n'est pas toujours annoncé ni atteint.
 */
export function SeriesLine({
  row: { score, round, matchday, bestOf, games },
  type,
  editionName,
  colors,
  tierOf,
  hasProfile,
  isTarget = false,
  children,
}: {
  readonly row: SeriesRow<LineGame>;
  readonly type: EditionType;
  /** Là où la page mêle plusieurs éditions. */
  readonly editionName?: string;
  readonly colors: readonly TeamWithColor[];
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
  /** L'adresse mène à elle : elle est ouverte, et à l'écran. */
  readonly isTarget?: boolean;
  /** Sous ses manches : un lien vers elle. */
  readonly children: ReactNode;
}) {
  const { t } = useI18n();
  const [first] = games;
  const { isOpen, toggle } = useOpenLine(first?.matchId ?? '', isTarget);
  const line = useRef<HTMLDivElement>(null);
  const { key } = useLocation();
  // Au Retour ou au rechargement, `usePageScroll` rend la hauteur quittée. `default` : la
  // première page ouverte, par un lien partagé.
  const isPop = useNavigationType() === NavigationType.Pop;
  // À l'arrivée seulement : ouvrir une ligne change aussi l'étape, sans quitter la page.
  const [isReturn] = useState(isPop && key !== 'default');
  useEffect(() => {
    if (isTarget && !isReturn) line.current?.scrollIntoView();
  }, [isTarget, isReturn]);
  const id = useId();
  const lineId = `${id}-line`;
  const gamesId = `${id}-games`;
  const isSingle = bestOf === 1 && games.length === 1;
  const place =
    seriesPlace(t, type, { round, matchday }) ??
    (type === 'inhouse' && first && t('edition.matchNumber', { n: first.matchNumber }));
  const about = [
    [editionName, place].filter(Boolean).join(', '),
    // Le format d'un match simple n'apprend rien : sa durée, si.
    isSingle && first
      ? t('series.minutes', { n: toMinutes(first.durationSeconds) })
      : bestOf !== null && t('series.bestOf', { n: bestOf }),
  ].filter(Boolean);

  return (
    <div ref={line} className="ak-series">
      <div className="ak-series-head">
        <button
          type="button"
          className="ak-series-toggle"
          aria-labelledby={lineId}
          aria-expanded={isOpen}
          aria-controls={gamesId}
          onClick={toggle}
        />
        <div id={lineId} className="ak-series-line">
          <MatchupTeams score={score} colors={colors} />
          <MatchupNote about={about.length === 0 ? null : about.join(' · ')} games={games} />
        </div>
      </div>
      <div id={gamesId} className="ak-series-games" hidden={!isOpen}>
        {games.map((game, i) => (
          <Game
            key={game.matchId}
            game={game}
            number={isSingle ? null : i + 1}
            tierOf={tierOf}
            hasProfile={hasProfile}
          />
        ))}
        {children}
      </div>
    </div>
  );
}

/** Une manche : son numéro, sa durée et son MVP, puis les deux équipes, le vainqueur d'abord. */
function Game({
  game,
  number,
  tierOf,
  hasProfile,
}: {
  readonly game: LineGame;
  /** Null pour un match simple : la ligne a déjà tout dit. */
  readonly number: number | null;
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  const { mvp } = game;
  return (
    <div className="ak-series-game">
      {number !== null && (
        <p className="ak-series-game-head">
          <strong>{t('series.game', { n: number })}</strong>{' '}
          {t('series.minutes', { n: toMinutes(game.durationSeconds) })}
          {mvp !== null && ` · ${t('edition.mvpNamed', { name: mvp })}`}
        </p>
      )}
      <GameSides game={game} tierOf={tierOf} hasProfile={hasProfile} />
    </div>
  );
}
