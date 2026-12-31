import { playerAverages } from '@arrakis/backend/domain';
import { useId } from 'react';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Deck } from './Deck.tsx';
import { PlayedChampions } from './PlayedChampions.tsx';
import {
  GAMES_FOR_WINRATE,
  isShortCareer,
  toldIn,
  type PlayerPageData,
  type PlayerSeason,
} from './player.ts';
import { PlayerAverages } from './PlayerAverages.tsx';

/** « Son jeu » : ses moyennes et ses champions. Trop peu de parties, et elle ne paraît pas. */
export function PlaySection({
  player,
  selected,
}: {
  readonly player: PlayerPageData;
  /** La saison choisie ; null : sa carrière. */
  readonly selected: PlayerSeason | null;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const { seasons } = player;
  const { games } = toldIn(player, selected);
  const averages = playerAverages(games);
  if (averages === null || isShortCareer(player)) return null;
  // Celle d'avant dans sa liste à lui : il a pu manquer une saison.
  const previous = (selected && seasons[seasons.indexOf(selected) + 1]) ?? null;
  const hasEnoughGames = player.matches.length >= GAMES_FOR_WINRATE;
  const title = t('play.title');

  return (
    <section className="pp-play" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>{title}</span>
      </SectionTitle>
      <Deck
        label={title}
        blocks={[
          {
            id: 'averages',
            title: t('play.averages'),
            shortTitle: t('play.averages.short'),
            content: (
              <PlayerAverages
                averages={averages}
                games={games}
                previous={
                  previous && { name: previous.name, games: toldIn(player, previous).games }
                }
                withWinrate={hasEnoughGames}
                // Dans une carrière de plusieurs saisons, « Ses records » le disent déjà.
                withWinStreak={selected !== null || seasons.length < 2}
              />
            ),
          },
          {
            id: 'champions',
            title: t('play.champions'),
            shortTitle: t('profile.champions'),
            content: <PlayedChampions games={games} withRecord={hasEnoughGames} />,
          },
        ]}
      />
    </section>
  );
}
