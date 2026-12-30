import type { EditionType } from '@arrakis/backend/domain';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { HasProfile } from '../../shared/identity/PlayerLink.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { Block } from '../../shared/layout/Block.tsx';
import { Tabs } from '../../shared/layout/Tabs.tsx';
import type { TierOf } from '../../shared/matchup/GameSides.tsx';
import { ScheduledMatchup } from '../../shared/matchup/ScheduledMatchup.tsx';
import { seriesPlace } from '../../shared/matchup/series-place.ts';
import type { HistoryLine } from './edition.ts';
import { SeriesLine } from './SeriesLine.tsx';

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
      <ol className="ev-matches">
        {lines.map((line) => {
          // Masquée et non retirée : une série garde ce que le visiteur a ouvert ou refermé.
          const isHidden = selected !== ALL && placeOf(line) !== selected;
          return line.kind === 'series' ? (
            <li key={line.row.games[0]?.matchId} hidden={isHidden}>
              <SeriesLine
                row={line.row}
                editionId={editionId}
                type={type}
                colors={colors}
                tierOf={tierOf}
                hasProfile={hasProfile}
                isTarget={line.row.games.some(({ matchId }) => matchId === targetMatchId)}
              />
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
