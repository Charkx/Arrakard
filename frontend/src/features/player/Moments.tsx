import { computeTotals, mostPlayedChampions, type Moment } from '@arrakis/backend/domain';
import { Link } from 'react-router-dom';
import { ChampionSplash } from '../../shared/components/ChampionSplash.tsx';
import { toMinutes } from '../../shared/duration.ts';
import { useFullDate } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { PlayedMatch, WonTitle } from './player.ts';

/** Ce que montre la tuile d'un moment. */
interface ShownMoment {
  readonly label: string;
  readonly value: string;
  readonly detail: string | null;
  /** Celui de son illustration ; null pour un événement externe, qui n'a pas de match. */
  readonly champion: string | null;
  /** Son événement ou son match ; null s'il en couvre plusieurs. */
  readonly to: string | null;
}

/** Ses moments forts (glossaire), chacun sur l'illustration de son champion. */
export function Moments({
  moments,
  ...told
}: {
  readonly moments: readonly Moment<PlayedMatch, WonTitle>[];
} & Told) {
  const describe = useMoment(told);
  if (moments.length === 0) return null;
  return (
    <ul className="pp-moments">
      {moments.map((moment) => (
        <li key={moment.kind}>
          <MomentTile {...describe(moment)} />
        </li>
      ))}
    </ul>
  );
}

function MomentTile({ label, value, detail, champion, to }: ShownMoment) {
  const content = (
    <>
      {champion !== null && <ChampionSplash champion={champion} loading="lazy" />}
      <span className="pp-moment-label">{label}</span>
      <h3>{value}</h3>
      {detail !== null && <p>{detail}</p>}
    </>
  );
  return to === null ? (
    <div className="pp-moment">{content}</div>
  ) : (
    <Link className="pp-moment" to={to}>
      {content}
    </Link>
  );
}

/** Ce que raconte la page : une saison, ou toute la carrière. */
interface Told {
  readonly games: readonly PlayedMatch[];
  readonly titleCount: number;
  /** L'équipe en face, match par match. */
  readonly opponents: ReadonlyMap<string, string>;
}

function useMoment({ games, titleCount, opponents }: Told) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const dateOf = useFullDate();

  const gameValue = (kind: GameMoment['kind'], game: PlayedMatch): string => {
    const { champion, kills, deaths, assists } = game;
    switch (kind) {
      case 'firstGame':
        return t('profile.moment.firstGame.value', { champion });
      case 'bestGame':
        return t('profile.moment.bestGame.value', {
          score: [kills, deaths, assists].join(' / '),
          champion,
        });
      case 'mostKills':
        return t(`profile.moment.kills.${plural(kills)}`, { n: kills });
      case 'mostAssists':
        return t(`profile.moment.assists.${plural(assists)}`, { n: assists });
      case 'longestGame': {
        const minutes = toMinutes(game.durationSeconds);
        return t(`profile.moment.minutes.${plural(minutes)}`, { n: minutes });
      }
    }
  };

  const gameDetail = (kind: GameMoment['kind'], game: PlayedMatch): string => {
    const { editionName: edition, editionDate, matchId } = game;
    if (kind === 'firstGame') {
      return t('profile.moment.firstGame.detail', { edition, date: dateOf(editionDate) });
    }
    const team = opponents.get(matchId);
    return team === undefined ? edition : `${t('history.against', { team })}, ${edition}`;
  };

  return (moment: Moment<PlayedMatch, WonTitle>): ShownMoment => {
    if (moment.kind === 'lastTitle') {
      const { editionId, name } = moment.title;
      const played = games.filter((game) => game.editionId === editionId);
      const { wins, losses } = computeTotals(played);
      return {
        label: t(titleCount > 1 ? 'profile.moment.lastTitle' : 'profile.moment.onlyTitle'),
        value: t('profile.moment.title.value', { name }),
        detail: played.length === 0 ? null : t('history.record', { w: wins, l: losses }),
        champion: mostPlayedChampions(played)[0]?.champion ?? null,
        to: `/event/${editionId}`,
      };
    }
    if (moment.kind === 'manyChampions') {
      const count = t(`history.games.${plural(games.length)}`, { n: games.length });
      return {
        label: t('profile.moment.manyChampions'),
        value: t('profile.moment.manyChampions.value', { n: moment.champions }),
        detail: t('profile.moment.manyChampions.detail', { games: count }),
        // Le moins joué, comme la maquette : les autres moments montrent déjà ses favoris.
        champion: mostPlayedChampions(games).at(-1)?.champion ?? null,
        to: null,
      };
    }
    const { kind, game } = moment;
    return {
      label: t(kind === 'firstGame' ? 'profile.moment.firstGame' : `edition.highlight.${kind}`),
      value: gameValue(kind, game),
      detail: gameDetail(kind, game),
      champion: game.champion,
      to: `/event/${game.editionId}?match=${game.matchId}`,
    };
  };
}

type GameMoment = Extract<Moment<PlayedMatch, WonTitle>, { readonly game: PlayedMatch }>;
