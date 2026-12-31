import { bestRating } from '@arrakis/backend/domain';
import { useId } from 'react';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { Deck } from './Deck.tsx';
import { PlayedChampions } from './PlayedChampions.tsx';
import {
  hasTakenPart,
  isShortCareer,
  stepsIn,
  type PlayerPageData,
  type PlayerProfile,
  type PlayerSeason,
} from './player.ts';
import { PlayerPosition } from './PlayerPosition.tsx';
import { PlayerRecords } from './PlayerRecords.tsx';
import { RatingCurve } from './RatingCurve.tsx';
import { RatingOrigin } from './RatingOrigin.tsx';

/** « Sa note » : d'où elle vient, son chemin, puis ses records, sa place au classement ou ses champions. */
export function RatingSection({
  player,
  profile,
  selected,
  isCurrent,
}: {
  readonly player: PlayerPageData;
  /** Son profil dans la saison montrée. */
  readonly profile: PlayerProfile;
  /** La saison choisie ; null : sa carrière. */
  readonly selected: PlayerSeason | null;
  readonly isCurrent: boolean;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const { season, seasonName, nickname, playerId } = profile;
  const spansSeasons = selected === null && player.seasons.length > 1;
  const title = t(spansSeasons ? 'rating.title.career' : 'rating.title');
  const unrated = hasTakenPart(player)
    ? 'profile.unrated'
    : seasonName === null
      ? 'lb.season.none'
      : 'profile.noGames';
  const steps = stepsIn(player.timeline, selected === null ? player.seasons : [selected]);

  return (
    <section id="rating" className="pp-rating ak-jump-target" aria-labelledby={titleId}>
      <SectionTitle>
        <span id={titleId}>{title}</span>
      </SectionTitle>
      {season === null || seasonName === null ? (
        <Block>
          <p className="pp-message">{t(unrated)}</p>
        </Block>
      ) : (
        <Deck
          label={title}
          blocks={[
            {
              id: 'origin',
              title: t('rating.origin', { n: season.rating }),
              shortTitle: t('rating.origin.short'),
              content: (
                <RatingOrigin season={season} seasonName={seasonName} isCurrent={isCurrent} />
              ),
            },
            // Un seul point ne fait pas une courbe.
            ...(steps.length > 1
              ? [
                  {
                    id: 'curve',
                    title: t('timeline.title'),
                    shortTitle: t('timeline.title.short'),
                    content: <RatingCurve steps={steps} />,
                  },
                ]
              : []),
            spansSeasons
              ? {
                  id: 'records',
                  title: t('records.title'),
                  shortTitle: t('records.title.short'),
                  content: <PlayerRecords player={player} />,
                }
              : isShortCareer(player)
                ? {
                    id: 'champions',
                    title: t('play.champions'),
                    shortTitle: t('profile.champions'),
                    content: <PlayedChampions games={player.matches} withRecord={false} />,
                  }
                : {
                    id: 'position',
                    title: t('position.title', { name: nickname }),
                    shortTitle: t('position.title.short'),
                    content: (
                      <PlayerPosition
                        playerId={playerId}
                        closedSeasonId={isCurrent ? null : profile.seasonId}
                        bestRating={bestRating(steps.map(({ rating }) => rating))}
                      />
                    ),
                  },
          ]}
        />
      )}
    </section>
  );
}
