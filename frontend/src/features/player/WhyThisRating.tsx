import type { RatingBreakdown, Role } from '@arrakis/backend/domain';
import type { TextKey } from '../../shared/i18n/dictionary.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Bar } from './Bar.tsx';

/**
 * « D'où vient la note » (cas d'usage V10) : l'explication de note calculée
 * par le domaine, mise en phrases. Le navigateur n'enregistre rien : il lit
 * les étapes du calcul, les additionne pour l'affichage et choisit la phrase.
 */
export function WhyThisRating({
  breakdown,
  role,
}: {
  readonly breakdown: RatingBreakdown;
  readonly role: Role;
}) {
  const { t, language } = useI18n();
  const { steps, result } = breakdown;
  if (!steps) return null;

  const number = (value: number, digits = 1) =>
    new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const percent = (rate: number) => number(rate * 100, 0);
  const roleName = t(`role.${role}`);
  const sum =
    steps.contributions.impact + steps.contributions.consistency + steps.contributions.clutch;
  const same = (a: number, b: number) => Math.abs(a - b) < 0.005;

  const reliable = steps.reliability >= 1;
  const weighted =
    !same(steps.kda.unweighted, steps.kda.weighted) ||
    !same(steps.winrate.unweighted, steps.winrate.weighted);
  const floored = steps.ratingBeforeFloor < 60;

  return (
    <>
      <p className="why-intro">{t('why.intro')}</p>

      <ul className="why-contributions">
        <Contribution
          label={t('profile.attr.impact')}
          source="why.impact.source"
          value={result.impact}
          points={number(steps.contributions.impact, 2)}
        />
        <Contribution
          label={t('profile.attr.consistency')}
          source="why.consistency.source"
          value={result.consistency}
          points={number(steps.contributions.consistency, 2)}
        />
        <Contribution
          label={t('profile.attr.clutch')}
          source="why.clutch.source"
          value={result.clutch}
          points={number(steps.contributions.clutch, 2)}
        />
      </ul>
      <p className="why-total">
        {t('why.total', { sum: number(sum, 2), raw: steps.ratingBeforeFloor })}
      </p>

      <ul className="why-rules">
        <Rule
          title={t('why.rule.baseline', { roles: t(`role.${role}.plural`) })}
          effect={`KDA ${number(steps.roleBaseline.kda)} · ${percent(steps.roleBaseline.winrate)} %`}
          text={t('why.rule.baseline.text', {
            role: roleName,
            kda: number(steps.roleBaseline.kda),
          })}
        />
        <Rule
          title={t('why.rule.prestige')}
          {...(weighted
            ? {
                effect: `KDA ${number(steps.kda.unweighted)} → ${number(steps.kda.weighted)}`,
                text: t('why.rule.prestige.text', {
                  kdaFrom: number(steps.kda.unweighted),
                  kdaTo: number(steps.kda.weighted),
                  wrFrom: percent(steps.winrate.unweighted),
                  wrTo: percent(steps.winrate.weighted),
                }),
              }
            : { text: t('why.rule.prestige.none'), off: true })}
        />
        <Rule
          title={t('why.rule.cap')}
          {...(steps.kda.capped
            ? {
                effect: `KDA ${number(steps.kda.weighted)} → 8`,
                text: t('why.rule.cap.text', { kda: number(steps.kda.weighted) }),
              }
            : { text: t('why.rule.cap.none'), off: true })}
        />
        {reliable ? (
          <Rule
            title={t('why.rule.reliability.full')}
            text={t('why.rule.reliability.full.text', { games: breakdown.games })}
            off
          />
        ) : (
          <Rule
            title={t('why.rule.reliability')}
            effect={`KDA ${number(steps.kda.afterCap)} → ${number(steps.kda.reliable)}`}
            text={t('why.rule.reliability.text', {
              games: breakdown.games,
              share: percent(steps.reliability),
              role: roleName,
              kdaFrom: number(steps.kda.afterCap),
              kdaTo: number(steps.kda.reliable),
              wrFrom: percent(steps.winrate.weighted),
              wrTo: percent(steps.winrate.reliable),
            })}
          />
        )}
        <Rule
          title={t('why.rule.floor')}
          {...(floored
            ? {
                effect: `${String(steps.ratingBeforeFloor)} → 60`,
                text: t('why.rule.floor.text', { raw: steps.ratingBeforeFloor }),
              }
            : { text: t('why.rule.floor.none'), off: true })}
        />
      </ul>

      <p className="why-rating">
        <span>{t('why.rating')}</span>
        <span className="why-rating-value">{result.rating}</span>
      </p>
    </>
  );
}

function Contribution({
  label,
  source,
  value,
  points,
}: {
  readonly label: string;
  readonly source: TextKey;
  readonly value: number;
  readonly points: string;
}) {
  const { t } = useI18n();
  return (
    <li className="why-contribution">
      <span>
        <span className="why-label">{label}</span>
        <span className="why-detail">
          {value} · {t(source)}
        </span>
      </span>
      <Bar percent={value} />
      <span className="why-points">+{points}</span>
    </li>
  );
}

function Rule({
  title,
  text,
  effect,
  off = false,
}: {
  readonly title: string;
  readonly text: string;
  readonly effect?: string;
  readonly off?: boolean;
}) {
  const { t } = useI18n();
  return (
    <li className={`why-rule${off ? ' off' : ''}`}>
      <span className="why-rule-title">{title}</span>
      <span className="why-rule-effect">{effect ?? t('why.effect.none')}</span>
      <p className="why-rule-text">{text}</p>
    </li>
  );
}
