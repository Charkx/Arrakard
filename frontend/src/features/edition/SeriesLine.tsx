import type { EditionType } from '@arrakis/backend/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';
import { Button } from '../../shared/components/Button.tsx';
import { useCopy } from '../../shared/copy.ts';
import { toMinutes } from '../../shared/duration.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { GameSides, type TierOf } from '../../shared/matchup/GameSides.tsx';
import { MatchupNote } from '../../shared/matchup/MatchupNote.tsx';
import { MatchupTeams } from '../../shared/matchup/MatchupTeams.tsx';
import { seriesPlace } from '../../shared/matchup/series-place.ts';
import type { SeriesRow } from '../../shared/matchup/series-rows.ts';
import { ShareResult } from '../../shared/share/Share.tsx';
import type { EditionMatch } from './edition.ts';

/**
 * Une série et son score (maquette : `evenement-serie-ouverte`) ; ouverte, ses manches et les dix
 * joueurs de chacune. Le bouton couvre la ligne sans la contenir, et les équipes passent devant :
 * un lien dans un bouton, ou dans un `<summary>`, n'est pas toujours annoncé ni atteint.
 */
export function SeriesLine({
  editionId,
  row: { score, round, matchday, bestOf, games },
  type,
  colors,
  tierOf,
  hasProfile,
  isTarget,
}: {
  readonly editionId: string;
  readonly row: SeriesRow<EditionMatch>;
  readonly type: EditionType;
  readonly colors: readonly TeamWithColor[];
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
  /** L'adresse mène à elle : elle est ouverte, et à l'écran. */
  readonly isTarget: boolean;
}) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(isTarget);
  const line = useRef<HTMLDivElement>(null);
  const { key } = useLocation();
  // Au Retour ou au rechargement, `usePageScroll` rend la hauteur quittée. `default` : la
  // première page ouverte, par un lien partagé.
  const isReturn = useNavigationType() === NavigationType.Pop && key !== 'default';
  useEffect(() => {
    if (isTarget && !isReturn) line.current?.scrollIntoView();
  }, [isTarget, isReturn]);
  const id = useId();
  const lineId = `${id}-line`;
  const gamesId = `${id}-games`;
  const [first] = games;
  const isSingle = bestOf === 1 && games.length === 1;
  const about = [
    seriesPlace(t, type, { round, matchday }) ??
      (type === 'inhouse' && first && t('edition.matchNumber', { n: first.matchNumber })),
    // Le format d'un match simple n'apprend rien : sa durée, si.
    isSingle && first
      ? t('series.minutes', { n: toMinutes(first.durationSeconds) })
      : bestOf !== null && t('series.bestOf', { n: bestOf }),
  ].filter((part) => typeof part === 'string');

  return (
    <div ref={line} className="ev-match">
      <div className="ev-match-head">
        <button
          type="button"
          className="ev-match-toggle"
          aria-labelledby={lineId}
          aria-expanded={isOpen}
          aria-controls={gamesId}
          onClick={() => {
            setIsOpen(!isOpen);
          }}
        />
        <div id={lineId} className="ev-match-line">
          <MatchupTeams score={score} colors={colors} />
          <MatchupNote about={about.length === 0 ? null : about.join(' · ')} games={games} />
        </div>
      </div>
      <div id={gamesId} className="ev-games" hidden={!isOpen}>
        {games.map((game, i) => (
          <Game
            key={game.matchId}
            game={game}
            number={isSingle ? null : i + 1}
            tierOf={tierOf}
            hasProfile={hasProfile}
          />
        ))}
        {first && <CopySeriesLink editionId={editionId} matchId={first.matchId} />}
      </div>
    </div>
  );
}

/** Copie l'adresse qui ouvre la page sur cette série. */
function CopySeriesLink({
  editionId,
  matchId,
}: {
  readonly editionId: string;
  readonly matchId: string;
}) {
  const { t } = useI18n();
  const url = `${window.location.origin}/event/${editionId}?match=${matchId}`;
  const { copy, result } = useCopy(url);
  return (
    <div className="ev-copy">
      <Button variant="quiet" onClick={copy}>
        {t('edition.copySeries')}
      </Button>
      <ShareResult url={url} result={result} />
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
  readonly game: EditionMatch;
  /** Null pour un match simple : la ligne a déjà tout dit. */
  readonly number: number | null;
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  const { mvp } = game;
  return (
    <div className="ev-game">
      {number !== null && (
        <p className="ev-game-head">
          <strong>{t('series.game', { n: number })}</strong>{' '}
          {t('series.minutes', { n: toMinutes(game.durationSeconds) })}
          {mvp !== null && ` · ${t('edition.mvpNamed', { name: mvp })}`}
        </p>
      )}
      <GameSides game={game} tierOf={tierOf} hasProfile={hasProfile} />
    </div>
  );
}
