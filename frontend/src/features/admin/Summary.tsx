import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formulaName } from '../../shared/formula.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { closedSeasonOf, type AdminEdition, type AdminSummary, type LatestRules } from './admin.ts';
import { useEditionLabel } from './edition-label.ts';

/** Une carte de résumé : un libellé, une valeur, une précision. */
function SummaryCard({
  label,
  value,
  detail,
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly detail?: ReactNode;
}) {
  return (
    <section aria-label={label}>
      <Block>
        <p className="admin-card-label">{label}</p>
        {typeof value === 'string' ? <p className="admin-card-value">{value}</p> : value}
        {detail}
      </Block>
    </section>
  );
}

/** Ce qui permet de choisir l'édition à publier (#150). */
interface EditionChoice {
  readonly toPublish: AdminEdition | null;
  /** Une publication est en cours d'envoi : on ne change pas d'édition. */
  readonly locked: boolean;
  readonly onChoose: (editionId: string) => void;
}

/** Les trois cartes du haut : à publier, prochain événement, formule de note. */
export function Summary({
  summary: { editionsWithDrafts, next },
  latest,
  ...choice
}: EditionChoice & {
  readonly summary: AdminSummary;
  readonly latest: LatestRules;
}) {
  const { t } = useI18n();
  const registrations = (edition: AdminEdition) => {
    if (edition.capacity !== null) {
      return t('admin.summary.registrations.capacity', {
        n: edition.registrationCount,
        capacity: edition.capacity,
      });
    }
    return edition.registrationCount === 1
      ? t('admin.summary.registrations.one')
      : t('admin.summary.registrations', { n: edition.registrationCount });
  };

  return (
    <div className="admin-summary">
      <ToPublishCard editionsWithDrafts={editionsWithDrafts} {...choice} />
      <SummaryCard
        label={t('admin.summary.next')}
        value={next?.name ?? t('admin.summary.noNext')}
        detail={
          next === null ? undefined : <p className="admin-card-detail">{registrations(next)}</p>
        }
      />
      <SummaryCard
        label={t('admin.summary.rules')}
        value={formulaName(latest.formulaNumber)}
        detail={
          <>
            <p className="admin-card-detail">{t(`admin.rules.${latest.rules}.detail`)}</p>
            <Link className="admin-card-link" to="/patch-notes">
              {t('patch.title')} →
            </Link>
          </>
        }
      />
    </div>
  );
}

/** L'édition à publier ; une liste pour en changer quand plusieurs ont des brouillons. */
function ToPublishCard({
  editionsWithDrafts,
  toPublish,
  locked,
  onChoose,
}: EditionChoice & { readonly editionsWithDrafts: readonly AdminEdition[] }) {
  const { t } = useI18n();
  const labelOf = useEditionLabel();
  if (toPublish === null) {
    return <SummaryCard label={t('admin.summary.toPublish')} value={t('admin.summary.nothing')} />;
  }
  const closedSeason = closedSeasonOf(toPublish);
  return (
    <SummaryCard
      label={t('admin.summary.toPublish')}
      value={
        editionsWithDrafts.length === 1 ? (
          toPublish.name
        ) : (
          <select
            className="admin-card-choice"
            aria-label={t('admin.summary.choose')}
            value={toPublish.editionId}
            disabled={locked}
            onChange={(e) => {
              onChoose(e.target.value);
            }}
          >
            {editionsWithDrafts.map((edition) => (
              <option key={edition.editionId} value={edition.editionId}>
                {closedSeasonOf(edition) === null
                  ? labelOf(edition)
                  : t('admin.summary.closedOption', { edition: labelOf(edition) })}
              </option>
            ))}
          </select>
        )
      }
      detail={
        <>
          <span className="admin-badge-draft">{t('admin.summary.draft')}</span>
          {closedSeason !== null && (
            <p className="admin-card-detail">
              {t('admin.publish.seasonClosed', { season: closedSeason.name })}
            </p>
          )}
        </>
      }
    />
  );
}
