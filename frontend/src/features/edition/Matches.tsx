import type { EditionType } from '@arrakis/backend/domain';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../shared/components/Button.tsx';
import { useCopy } from '../../shared/copy.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import type { TierOf } from '../../shared/matchup/GameSides.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import { SeriesLine } from '../../shared/matchup/SeriesLine.tsx';
import { seriesPlace } from '../../shared/matchup/series-place.ts';
import { ShareResult } from '../../shared/share/Share.tsx';
import type { HistoryLine } from './edition.ts';

const ALL = 'all';

/**
 * Toutes les séries, la plus récente d'abord, à filtrer par tour ou par journée. Un match annulé
 * ou perdu par forfait (ADR 0064) reste dans sa journée.
 */
export function Matches({
  editionId,
  type,
  lines,
  label,
  colors,
  tierOf,
  hasProfile,
}: {
  readonly editionId: string;
  readonly type: EditionType;
  readonly lines: readonly HistoryLine[];
  /** Le titre de la section, qui nomme aussi les filtres. */
  readonly label: string;
  readonly colors: readonly TeamWithColor[];
  readonly tierOf: TierOf;
  readonly hasProfile: HasProfile;
}) {
  const { t } = useI18n();
  // Une manche suffit à désigner sa série : l'historique d'un joueur mène ici.
  const [params] = useSearchParams();
  const targetMatchId = params.get('match');
  const [selected, setSelected] = useState(ALL);

  const placeOf = (line: HistoryLine) =>
    seriesPlace(t, type, line.kind === 'series' ? line.row : { ...line.match, round: null });
  const places = [...new Set(lines.flatMap((line) => placeOf(line) ?? []))];
  const list = (
    <Block>
      <ol className="ak-series-list">
        {lines.map((line) => {
          // Masquée et non retirée : une série garde ce que le visiteur a ouvert ou refermé.
          const isHidden = selected !== ALL && placeOf(line) !== selected;
          const first = line.kind === 'series' ? line.row.games[0] : undefined;
          return line.kind === 'series' ? (
            <li key={first?.matchId} hidden={isHidden}>
              <SeriesLine
                row={line.row}
                type={type}
                colors={colors}
                tierOf={tierOf}
                hasProfile={hasProfile}
                isTarget={line.row.games.some(({ matchId }) => matchId === targetMatchId)}
              >
                {first && <CopySeriesLink editionId={editionId} matchId={first.matchId} />}
              </SeriesLine>
            </li>
          ) : (
            <li key={line.match.scheduledMatchId} className="ev-ruled" hidden={isHidden}>
              <ScheduledMatchup match={line.match} colors={colors} />
            </li>
          );
        })}
      </ol>
    </Block>
  );
  // Une In House n'a que des matchs simples, et au plus une finale : rien à filtrer.
  if (type === 'inhouse' || places.length < 2) return list;
  return (
    <Tabs
      label={label}
      tabs={[
        { id: ALL, label: t('edition.matches.all') },
        ...places.map((place) => ({ id: place, label: place })),
      ]}
      selected={selected}
      onSelect={setSelected}
    >
      {list}
    </Tabs>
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
