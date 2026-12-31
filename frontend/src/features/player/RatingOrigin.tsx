import { nextTierOf, RATING_FORMULA } from '@arrakis/backend/domain';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { ratingDelta } from '../../shared/rating-delta.ts';
import { Bar } from './Bar.tsx';
import { Delta } from './Delta.tsx';
import { FormulaMention } from './FormulaMention.tsx';
import type { SeasonRatingView } from './player.ts';
import { WhyThisRating } from './WhyThisRating.tsx';

/** « D'où viennent ses points » : ses sous-notes, le palier suivant, et le calcul à déplier. */
export function RatingOrigin({
  season,
  seasonName,
  isCurrent,
}: {
  readonly season: SeasonRatingView;
  readonly seasonName: string;
  /** Une saison close n'a plus ni dernière édition, ni palier à atteindre. */
  readonly isCurrent: boolean;
}) {
  const { t } = useI18n();
  const { breakdown, role } = season;
  const delta = isCurrent ? ratingDelta(season) : 0;
  return (
    <>
      <ul className="pp-subratings">
        {(['impact', 'consistency', 'clutch'] as const).map((kind) => (
          <li key={kind}>
            <span>{t(`profile.attr.${kind}`)}</span>
            <Bar percent={season[kind]} />
            <strong>{season[kind]}</strong>
          </li>
        ))}
      </ul>
      {/* Sans les étapes du calcul, rien à expliquer, et pas de distance sûre. */}
      {breakdown.steps && (
        <TowardsNextTier season={season} seasonName={seasonName} isCurrent={isCurrent} />
      )}
      {delta !== 0 && (
        <p className="pp-note-line">
          <Delta value={delta} /> {t('profile.sinceLastEdition')}
        </p>
      )}
      {breakdown.steps && (
        <details className="pp-calculation">
          <summary>{t('why.open')}</summary>
          <WhyThisRating breakdown={breakdown} role={role} />
          {/* La formule du jour n'est pas forcément celle d'une saison close. */}
          {isCurrent && <FormulaMention />}
        </details>
      )}
    </>
  );
}

/** Le chemin vers le palier suivant, ou ce qu'il en restait à la fin d'une saison close. */
function TowardsNextTier({
  season,
  seasonName,
  isCurrent,
}: {
  readonly season: SeasonRatingView;
  readonly seasonName: string;
  readonly isCurrent: boolean;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  const nextTier = nextTierOf(season.breakdown);
  if (nextTier === null) return null;
  const { tier, pointsMissing, flooredFrom } = nextTier;
  // La phrase garde son `{points}` : la valeur s'y glisse en gras.
  const [before, after] = t(isCurrent ? 'profile.next' : 'profile.next.closed', {
    season: seasonName,
    tier: t(`tier.${tier}`),
  }).split('{points}');
  return (
    <>
      <p className="pp-note-line">
        {before}
        <strong>{t(`profile.next.points.${plural(pointsMissing)}`, { n: pointsMissing })}</strong>
        {after}
      </p>
      {flooredFrom !== null && (
        <p className="pp-note-line">
          {t(isCurrent ? 'profile.next.floored' : 'profile.next.floored.closed', {
            raw: flooredFrom,
            floor: RATING_FORMULA.floor,
          })}
        </p>
      )}
    </>
  );
}
