import { tierOf } from '@arrakis/backend/domain';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { NamedStep } from './player.ts';

/** Le cadre de la maquette : la courbe va de `left` à `right`, et de `top` à `bottom`. */
const FRAME = { width: 360, height: 160, left: 34, right: 340, top: 24, bottom: 150 };
/** La place d'une note écrite au-dessus de son point. */
const LABEL_WIDTH = 18;

/** « Sa progression » : sa note après chaque publication, deux étapes au moins. */
export function RatingCurve({
  steps,
}: {
  /** De la plus ancienne à la plus récente. */
  readonly steps: readonly NamedStep[];
}) {
  const facts = useStepFacts(steps);
  const ratings = steps.map(({ rating }) => rating);
  const low = Math.floor((Math.min(...ratings) - 4) / 10) * 10;
  const high = Math.min(100, Math.ceil((Math.max(...ratings) + 3) / 10) * 10);
  const gap = (FRAME.right - FRAME.left) / (steps.length - 1);
  const x = (index: number) => FRAME.left + index * gap;
  const y = (rating: number) =>
    FRAME.bottom - ((rating - low) / (high - low)) * (FRAME.bottom - FRAME.top);
  const written = writtenRatings(ratings, gap);

  return (
    <div className="pp-curve">
      {/* La liste qui suit dit la même chose, et davantage, à un lecteur d'écran. */}
      <svg viewBox={`0 0 ${String(FRAME.width)} ${String(FRAME.height)}`} aria-hidden="true">
        {Array.from({ length: (high - low) / 10 + 1 }, (_, i) => low + i * 10).map((rating) => (
          <g key={rating}>
            <path
              className="pp-curve-grid"
              d={`M${String(FRAME.left)} ${String(y(rating))}H${String(FRAME.right + 10)}`}
            />
            <text x={4} y={y(rating) + 4}>
              {rating}
            </text>
          </g>
        ))}
        {steps.map(
          ({ publicationId, seasonId }, i) =>
            i > 0 &&
            seasonId !== steps[i - 1]?.seasonId && (
              <path
                key={publicationId}
                className="pp-curve-season"
                d={`M${String(x(i - 0.5))} ${String(FRAME.top - 10)}V${String(FRAME.bottom + 4)}`}
              />
            ),
        )}
        <path
          className="pp-curve-line"
          d={`M${ratings.map((rating, i) => `${String(x(i))} ${String(y(rating))}`).join('L')}`}
        />
        {steps.map(({ publicationId, rating }, i) => (
          <g key={publicationId}>
            <circle cx={x(i)} cy={y(rating)} r={4.5}>
              <title>{facts[i]}</title>
            </circle>
            {written.has(i) && (
              <text className="pp-curve-rating" x={x(i)} y={y(rating) - 10}>
                {rating}
              </text>
            )}
          </g>
        ))}
      </svg>
      <p className="pp-curve-ends" aria-hidden="true">
        <span>{steps[0]?.editionName}</span>
        <span>{steps.at(-1)?.editionName}</span>
      </p>
      <ol className="sr-only">
        {steps.map(({ publicationId }, i) => (
          <li key={publicationId}>{facts[i]}</li>
        ))}
      </ol>
    </div>
  );
}

/**
 * Les points dont la note s'écrit : tous, s'ils ont la place. Sinon le dernier, le plus haut, le plus
 * bas et le premier, sauf ceux qui se toucheraient.
 */
function writtenRatings(ratings: readonly number[], gap: number): ReadonlySet<number> {
  if (gap >= LABEL_WIDTH) return new Set(ratings.keys());
  const written = new Set<number>();
  for (const index of [
    ratings.length - 1,
    ratings.indexOf(Math.max(...ratings)),
    ratings.indexOf(Math.min(...ratings)),
    0,
  ]) {
    if ([...written].every((other) => Math.abs(other - index) * gap >= LABEL_WIDTH)) {
      written.add(index);
    }
  }
  return written;
}

/** Chaque étape en une phrase : l'édition, le jour, la note, et ce que la publication a changé. */
function useStepFacts(steps: readonly NamedStep[]): readonly string[] {
  const { t, language } = useI18n();
  const day = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Paris',
  });
  const labels = numbered(
    steps.map(
      ({ editionName, publishedAt }) => `${editionName} · ${day.format(new Date(publishedAt))}`,
    ),
  );
  return steps.map(({ ratingBefore, rating, tier, seasonName }, i) => {
    const value = t('timeline.value', { step: labels[i] ?? '', rating });
    if (ratingBefore === null) return `${value}, ${t('timeline.first', { season: seasonName })}`;
    const delta = rating - ratingBefore;
    const tierBefore = tierOf(ratingBefore);
    return [
      value,
      delta === 0 ? t('timeline.unchanged') : `${delta > 0 ? '+' : ''}${String(delta)}`,
      ...(tierBefore === tier
        ? []
        : [t('timeline.tierChange', { from: t(`tier.${tierBefore}`), to: t(`tier.${tier}`) })]),
    ].join(', ');
  });
}

/** Une ligue peut publier plusieurs journées le même jour : à nom égal, un numéro les distingue. */
const numbered = (labels: readonly string[]): string[] =>
  labels.map((label, i) =>
    labels.indexOf(label) === labels.lastIndexOf(label)
      ? label
      : `${label} (${String(labels.slice(0, i + 1).filter((other) => other === label).length)})`,
  );
