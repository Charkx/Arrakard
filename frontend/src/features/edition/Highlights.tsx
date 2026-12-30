import { teamKey, type Tier } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { useI18n, useOneDecimal } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { ChampionSplash } from './ChampionSplash.tsx';
import type { editionHighlights } from './edition.ts';

type EditionHighlight = ReturnType<typeof editionHighlights>[number];

/** Les exploits (glossaire) d'une édition, chacun sur l'illustration de son champion. */
export function Highlights({
  highlights,
  nameOf,
  tierOf,
}: {
  readonly highlights: readonly EditionHighlight[];
  /** Le nom affiché d'une équipe. */
  readonly nameOf: (team: string) => string;
  readonly tierOf: (playerId: string) => Tier | null;
}) {
  return (
    <ul className="ev-highlights">
      {highlights.map((highlight) => (
        <HighlightTile key={highlight.kind} highlight={highlight} nameOf={nameOf} tierOf={tierOf} />
      ))}
    </ul>
  );
}

function HighlightTile({
  highlight: { kind, game, performance },
  nameOf,
  tierOf,
}: {
  readonly highlight: EditionHighlight;
} & Pick<Parameters<typeof Highlights>[0], 'nameOf' | 'tierOf'>) {
  const { t } = useI18n();
  const valueOf = useHighlightValue();
  const opponentOf = (team: string) =>
    nameOf(teamKey(team) === teamKey(game.teamA) ? game.teamB : game.teamA);
  // Le match le plus long est à ses dix joueurs : on montre son MVP.
  const shown =
    performance ??
    game.performances.find(({ nickname }) => nickname === game.mvp) ??
    game.performances[0];
  return (
    <li>
      {shown && <ChampionSplash champion={shown.champion} />}
      <h3>{t(`edition.highlight.${kind}`)}</h3>
      <p className="ev-highlight-value">{valueOf({ kind, game, performance })}</p>
      {performance === null ? (
        <p className="ev-highlight-who">
          {t('edition.highlight.winner', {
            winner: nameOf(game.winnerTeam),
            loser: opponentOf(game.winnerTeam),
          })}
        </p>
      ) : (
        <p className="ev-highlight-who">
          <PlayerAvatar
            playerId={performance.playerId}
            nickname={performance.nickname}
            tier={tierOf(performance.playerId)}
            role={performance.role}
          />
          <span>
            <Link to={`/player/${performance.playerId}`}>{performance.nickname}</Link>{' '}
            {t('edition.highlight.with', {
              champion: performance.champion,
              team: opponentOf(performance.team),
            })}
          </span>
        </p>
      )}
    </li>
  );
}

/** Le chiffre d'un exploit, écrit : « 9 / 0 / 13 », « 11 kills en une partie ». */
function useHighlightValue() {
  const { t } = useI18n();
  const oneDecimal = useOneDecimal();
  return ({ kind, game, performance }: EditionHighlight): string => {
    if (performance === null) {
      return t('edition.highlight.minutes', { n: Math.round(game.durationSeconds / 60) });
    }
    const { kills, deaths, assists, gold = 0 } = performance;
    if (kind === 'mostKills') return t('edition.highlight.kills', { n: kills });
    if (kind === 'mostAssists') return t('edition.highlight.assists', { n: assists });
    if (kind === 'mostGold') return t('edition.highlight.gold', { n: oneDecimal(gold / 1000) });
    return [kills, deaths, assists].join(' / ');
  };
}
