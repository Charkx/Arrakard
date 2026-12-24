import { tierOf, type CardLook } from '@arrakis/backend/domain';
import { useId, useState } from 'react';
import { PlayerCard } from '../../shared/components/PlayerCard.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { initialsOf } from '../../shared/identity/initials.ts';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import type { PlayerProfile, PlayerStep } from './player.ts';

/** L'échelle de la carte sur la maquette : 180 px de large. */
const CARD_SCALE = 0.56;

/** L'onglet Frise (cas d'usage V3) : la note après chaque publication, et la carte de ce moment. */
export function TimelineTab({
  profile,
  steps,
  look,
}: {
  readonly profile: PlayerProfile;
  /** De la plus ancienne à la plus récente. */
  readonly steps: readonly PlayerStep[];
  readonly look: CardLook;
}) {
  const { t, language } = useI18n();
  const rangeId = useId();
  // La plus récente d'abord : c'est la carte d'aujourd'hui.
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
  const labelOf = ({ editionName, publishedAt }: PlayerStep) =>
    `${editionName} · ${day.format(new Date(publishedAt))}`;

  return (
    <Block>
      <div className="pp-timeline">
        <PlayerCard
          nickname={profile.nickname}
          initials={initialsOf(profile.nickname)}
          rating={step.rating}
          tier={step.tier}
          teamTag={profile.teamTag}
          role={step.role}
          impact={step.impact}
          consistency={step.consistency}
          clutch={step.clutch}
          games={step.games}
          editionsPlayed={step.editionsPlayed}
          champions={step.topChampions}
          title={look.title}
          background={look.background}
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
                aria-valuetext={t('timeline.value', { step: labelOf(step), rating: step.rating })}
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
                      {labelOf(each)}
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
          <div aria-live="polite">
            <StepDetail step={step} label={labelOf(step)} nickname={profile.nickname} />
          </div>
        </div>
      </div>
    </Block>
  );
}

/** Ce que cette publication a changé pour le joueur. */
function StepDetail({
  step: { ratingBefore, rating, tier },
  label,
  nickname,
}: {
  readonly step: PlayerStep;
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
        {delta !== 0 && (
          <strong className={delta > 0 ? 'pp-up' : 'pp-down'}>
            {delta > 0 ? '+' : ''}
            {delta}
          </strong>
        )}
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
