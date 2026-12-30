import {
  teamKey,
  type Highlight,
  type ResultLine,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import { ChampionSplash } from '../components/ChampionSplash.tsx';
import { toMinutes } from '../duration.ts';
import { useI18n, useOneDecimal } from '../i18n/i18n.tsx';
import { PlayerAvatar } from '../identity/PlayerAvatar.tsx';
import { PlayerLink, type HasProfile } from '../identity/PlayerLink.tsx';
import './highlights.css';

/** Ce qu'une tuile montre de l'auteur d'un exploit. */
interface ShownPerformance extends ResultLine {
  readonly playerId: string;
  readonly nickname: string;
  readonly champion: string;
  readonly role: Role;
  readonly team: string;
  readonly gold?: number;
}

/** Un exploit et le match où il a eu lieu. */
export type ShownHighlight = Highlight<
  {
    readonly teamA: string;
    readonly teamB: string;
    readonly winnerTeam: string;
    /** Le pseudo du MVP. */
    readonly mvp: string | null;
    readonly durationSeconds: number;
    readonly performances: readonly ShownPerformance[];
  },
  ShownPerformance
>;

/** Les exploits (glossaire) d'une édition ou d'une équipe, chacun sur l'illustration de son champion. */
export function Highlights({
  highlights,
  nameOf,
  tierOf,
  hasProfile,
}: {
  readonly highlights: readonly ShownHighlight[];
  /** Le nom affiché d'une équipe. */
  readonly nameOf: (team: string) => string;
  readonly tierOf: (playerId: string) => Tier | null;
  readonly hasProfile: HasProfile;
}) {
  return (
    <ul className="ak-highlights">
      {highlights.map((highlight) => (
        <HighlightTile
          key={highlight.kind}
          highlight={highlight}
          nameOf={nameOf}
          tierOf={tierOf}
          hasProfile={hasProfile}
        />
      ))}
    </ul>
  );
}

function HighlightTile({
  highlight: { kind, game, performance },
  nameOf,
  tierOf,
  hasProfile,
}: {
  readonly highlight: ShownHighlight;
} & Pick<Parameters<typeof Highlights>[0], 'nameOf' | 'tierOf' | 'hasProfile'>) {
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
      {shown && <ChampionSplash champion={shown.champion} loading="lazy" />}
      <h3>{t(`edition.highlight.${kind}`)}</h3>
      <p className="ak-highlight-value">{valueOf({ kind, game, performance })}</p>
      {performance === null ? (
        <p className="ak-highlight-who">
          {t('edition.highlight.winner', {
            winner: nameOf(game.winnerTeam),
            loser: opponentOf(game.winnerTeam),
          })}
        </p>
      ) : (
        <p className="ak-highlight-who">
          <PlayerAvatar
            playerId={performance.playerId}
            nickname={performance.nickname}
            tier={tierOf(performance.playerId)}
            role={performance.role}
          />
          <span>
            <PlayerLink {...performance} hasProfile={hasProfile} />{' '}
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
  return ({ kind, game, performance }: ShownHighlight): string => {
    if (performance === null) {
      return t('edition.highlight.minutes', { n: toMinutes(game.durationSeconds) });
    }
    const { kills, deaths, assists, gold = 0 } = performance;
    if (kind === 'mostKills') return t('edition.highlight.kills', { n: kills });
    if (kind === 'mostAssists') return t('edition.highlight.assists', { n: assists });
    if (kind === 'mostGold') return t('edition.highlight.gold', { n: oneDecimal(gold / 1000) });
    return [kills, deaths, assists].join(' / ');
  };
}
