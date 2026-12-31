import {
  careerChapter,
  computeTotals,
  moments,
  mostPlayedChampions,
  seasonChapter,
} from '@arrakis/backend/domain';
import { useId } from 'react';
import { useFullDate } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Moments } from './Moments.tsx';
import {
  opponentsOf,
  teammatesIn,
  toldIn,
  type PlayerPageData,
  type PlayerProfile,
  type PlayerSeason,
  type SeasonRanking,
} from './player.ts';

/** À côté de la carte : le chapitre (glossaire), une phrase qui le résume, et ses moments forts. */
export function ChapterStory({
  player,
  profile,
  selected,
  isCurrent,
  ranking,
}: {
  readonly player: PlayerPageData;
  /** Son profil dans la saison montrée. */
  readonly profile: PlayerProfile;
  /** La saison choisie ; null : sa carrière. */
  readonly selected: PlayerSeason | null;
  readonly isCurrent: boolean;
  readonly ranking: SeasonRanking | undefined;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const careerStory = useCareerStory();
  const seasonStory = useSeasonStory();
  const { matches, seasons } = player;
  const { games, titles } = toldIn(player, selected);
  // Un événement externe n'a pas de match : ses badges disent que le joueur y était.
  const attended = [...matches, ...(player.badges ?? [])];
  const chapter =
    selected === null
      ? // Sans ses badges, un événement externe peut manquer : la page ne dit pas « une soirée ».
        player.badges === undefined
        ? 'wholeCareer'
        : careerChapter(attended)
      : seasonChapter({
          hasTitle: titles.length > 0,
          isFirst: selected.seasonId === seasons.at(-1)?.seasonId,
          isActive: isCurrent,
        });
  // Du premier au dernier, comme on raconte.
  const names = titles.map(({ name }) => name).toReversed();
  const [night] = attended;
  const story =
    selected !== null
      ? seasonStory(games, names)
      : careerStory({
          night: chapter === 'oneNight' ? night?.editionDate : undefined,
          mates: teammatesIn(player, profile, ranking)?.teammates.map((m) => m.nickname) ?? [],
          events: new Set(attended.map(({ editionId }) => editionId)).size,
          ratings: seasons.map(({ rating }) => String(rating.rating)).toReversed(),
          titles: names,
        });

  return (
    <section className="pp-story" aria-labelledby={titleId}>
      <h2 id={titleId}>{t(`profile.chapter.${chapter}`)}</h2>
      {story !== null && <p className="pp-story-text">{story}</p>}
      <Moments
        moments={moments({ games, allGames: matches, titles })}
        games={games}
        titleCount={titles.length}
        opponents={opponentsOf(player, profile.playerId)}
      />
    </section>
  );
}

/** « A, B et C », dans la langue affichée. */
function useList() {
  const { language } = useI18n();
  const format = new Intl.ListFormat(language === 'fr' ? 'fr-FR' : 'en-GB');
  return (items: readonly string[]) => format.format(items);
}

/** Une carrière en une phrase ; null sans aucun événement : la page ne dit pas zéro. */
function useCareerStory() {
  const { t } = useI18n();
  const plural = usePluralForm();
  const listOf = useList();
  const dateOf = useFullDate();
  return ({
    night,
    mates,
    events,
    ratings,
    titles,
  }: {
    /** La date de sa seule soirée. */
    readonly night: string | undefined;
    readonly mates: readonly string[];
    readonly events: number;
    /** De sa première saison à la dernière. */
    readonly ratings: readonly string[];
    readonly titles: readonly string[];
  }): string | null => {
    if (night !== undefined) {
      const date = dateOf(night);
      return mates.length === 0
        ? t('profile.story.night', { date })
        : t('profile.story.night.with', { date, names: listOf(mates) });
    }
    if (events === 0) return null;
    const n = ratings.length;
    const seasons =
      n === 1 || n === 2 || n === 3 || n === 4
        ? t(`profile.story.seasons.${n}`)
        : t('profile.story.seasons.more', { n });
    const parts = [
      seasons,
      t(`season.events.${plural(events)}`, { n: events }),
      ...(titles.length === 0
        ? []
        : [
            t(`profile.story.titles.${plural(titles.length)}`, {
              n: titles.length,
              names: listOf(titles),
            }),
          ]),
    ];
    const sentence = `${parts.join(', ')}.`;
    if (n < 2) return sentence;
    return `${sentence} ${t('profile.story.ratings', { ratings: listOf(ratings) })}`;
  };
}

/** Une saison en une phrase ; null sans partie lue. */
function useSeasonStory() {
  const { t } = useI18n();
  const plural = usePluralForm();
  const listOf = useList();
  return (games: PlayerPageData['matches'], titles: readonly string[]): string | null => {
    if (games.length === 0) return null;
    const { wins } = computeTotals(games);
    const [favourite, next] = mostPlayedChampions(games);
    const parts = [
      t(`history.games.${plural(games.length)}`, { n: games.length }),
      t(`profile.story.wins.${plural(wins)}`, { n: wins }),
      // À égalité, aucun n'est le plus joué.
      ...(favourite === undefined || favourite.games === next?.games
        ? []
        : [
            t(next === undefined ? 'profile.story.only' : 'profile.story.mostly', {
              champion: favourite.champion,
            }),
          ]),
    ];
    const sentence = `${parts.join(', ')}.`;
    if (titles.length === 0) return sentence;
    const won = t(`team.story.titles.${plural(titles.length)}`, {
      n: titles.length,
      names: listOf(titles),
    });
    return `${sentence} ${won}`;
  };
}
