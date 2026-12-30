import { tierOf, type CardBadge, type CardLook } from '@arrakis/backend/domain';
import { useId, useState } from 'react';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { initialsOf } from '../../shared/identity/initials.ts';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { Delta } from './Delta.tsx';
import { teamOf, type PlayerProfile, type TimelineStepView } from './player.ts';

/** L'échelle de la carte sur la maquette : 180 px de large. */
const CARD_SCALE = 0.56;

/** L'onglet Frise (cas d'usage V3) : la note après chaque publication, et la carte de ce moment. */
export function TimelineTab({
  profile,
  steps,
  look,
  badges,
}: {
  readonly profile: PlayerProfile;
  /** De la plus ancienne à la plus récente. */
  readonly steps: readonly TimelineStepView[];
  readonly look: CardLook;
  /** Ceux que porte sa carte dans cette saison : ceux d'aujourd'hui, ou d'alors si elle est passée. */
  readonly badges: readonly CardBadge[] | undefined;
}) {
  const { t, language } = useI18n();
  const rangeId = useId();
  // La plus récente d'abord : c'est la carte de cette saison.
  const [index, setIndex] = useState(steps.length - 1);
  const step = steps[index];
  if (step === undefined) {
    return (
      <Block>
        <p className="pp-message">
          {t(profile.seasonName === null ? 'lb.season.none' : 'profile.noGames')}
        </p>
      </Block>
    );
  }

  const day = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Paris',
  });
  const labels = numbered(
    steps.map(
      ({ editionName, publishedAt }) => `${editionName} · ${day.format(new Date(publishedAt))}`,
    ),
  );
  const label = labels[index] ?? '';

  return (
    <Block>
      <div className="pp-timeline">
        <PlayerCard
          playerId={profile.playerId}
          nickname={profile.nickname}
          initials={initialsOf(profile.nickname)}
          rating={step.rating}
          tier={step.tier}
          team={teamOf(profile)}
          season={profile.seasonName}
          role={step.role}
          impact={step.impact}
          consistency={step.consistency}
          clutch={step.clutch}
          games={step.games}
          champions={step.topChampions}
          title={look.title}
          background={look.background}
          badges={badges}
          scale={CARD_SCALE}
        />
        <div className="pp-timeline-side">
          {steps.length > 1 && (
            <>
              <label className="pp-timeline-hint" htmlFor={rangeId}>
                {t('timeline.slide')}
              </label>
              <input
                id={rangeId}
                type="range"
                min={0}
                max={steps.length - 1}
                value={index}
                aria-valuetext={t('timeline.value', { step: label, rating: step.rating })}
                onChange={(event) => {
                  setIndex(event.target.valueAsNumber);
                }}
              />
              <ol className="pp-steps">
                {steps.map((each, i) => (
                  <li key={each.publicationId}>
                    <button
                      type="button"
                      className="pp-step"
                      aria-pressed={i === index}
                      onClick={() => {
                        setIndex(i);
                      }}
                    >
                      {labels[i]}
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
          <div aria-live="polite">
            <StepDetail step={step} label={label} nickname={profile.nickname} />
          </div>
        </div>
      </div>
    </Block>
  );
}

/** Une ligue peut publier plusieurs journées le même jour : à nom égal, un numéro les distingue. */
const numbered = (labels: readonly string[]): string[] =>
  labels.map((label, i) =>
    labels.indexOf(label) === labels.lastIndexOf(label)
      ? label
      : `${label} (${labels.slice(0, i + 1).filter((other) => other === label).length})`,
  );

/** Ce que cette publication a changé pour le joueur. */
function StepDetail({
  step: { ratingBefore, rating, tier },
  label,
  nickname,
}: {
  readonly step: TimelineStepView;
  readonly label: string;
  readonly nickname: string;
}) {
  const { t } = useI18n();
  const delta = ratingBefore === null ? 0 : rating - ratingBefore;
  const tierBefore = ratingBefore === null ? tier : tierOf(ratingBefore);
  return (
    <>
      <p className="pp-step-head">
        <span className="pp-step-rating">{rating}</span>
        {delta !== 0 && <Delta value={delta} />}
        <span className="pp-timeline-hint">{t('timeline.after', { step: label })}</span>
      </p>
      {ratingBefore === null && (
        <p className="pp-message">{t('timeline.first', { name: nickname, rating })}</p>
      )}
      {ratingBefore !== null && delta === 0 && (
        <p className="pp-message">{t('timeline.unchanged')}</p>
      )}
      {tierBefore !== tier && (
        <p className="pp-step-tier">
          {t('timeline.tierChange')} <TierLabel tier={tierBefore} /> → <TierLabel tier={tier} />
        </p>
      )}
    </>
  );
}
