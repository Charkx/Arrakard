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
  type PlayerProfile,
  type PlayerSeason,
} from './player.ts';
import { PlayerAverages } from './PlayerAverages.tsx';
import { RoleComparison } from './RoleComparison.tsx';

/** « Son jeu » : ses moyennes, ses champions, et lui dans son rôle. Trop peu de parties, et elle ne paraît pas. */
export function PlaySection({
  player,
  profile,
  selected,
}: {
  readonly player: PlayerPageData;
  /** Son profil dans la saison montrée : la dernière, pour toute sa carrière. */
  readonly profile: PlayerProfile;
  /** La saison choisie ; null : sa carrière. */
  readonly selected: PlayerSeason | null;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const { seasons } = player;
  const { playerId, nickname, season, seasonId, seasonName } = profile;
  const { games } = toldIn(player, selected);
  const averages = playerAverages(games);
  if (averages === null || isShortCareer(player)) return null;
  // Celle d'avant dans sa liste à lui : il a pu manquer une saison.
  const previous = (selected && seasons[seasons.indexOf(selected) + 1]) ?? null;
  const spansSeasons = selected === null && seasons.length > 1;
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
                withWinStreak={!spansSeasons}
              />
            ),
          },
          {
            id: 'champions',
            title: t('play.champions'),
            shortTitle: t('profile.champions'),
            content: <PlayedChampions games={games} withRecord={hasEnoughGames} />,
          },
          // Sans note, il n'a ni rôle ni sous-notes à comparer.
          ...(season === null || seasonId === null
            ? []
            : [
                {
                  id: 'role',
                  title: t('play.role'),
                  shortTitle: t('play.role.short'),
                  content: (
                    <RoleComparison
                      playerId={playerId}
                      nickname={nickname}
                      role={season.role}
                      seasonId={seasonId}
                      seasonName={
                        games.some((game) => game.seasonId !== seasonId) ? seasonName : null
                      }
                    />
                  ),
                },
              ]),
        ]}
      />
    </section>
  );
}
