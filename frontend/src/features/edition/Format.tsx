import { isLeague, type EditionType, type ScoringRules } from '@arrakis/backend/domain';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';

/** Les règles du barème, dans l'ordre où elles se lisent. */
const RULES = ['win', 'loss', 'kill', 'assist', 'death', 'mvpEvent', 'mvpMatch'] as const;

/** L'onglet Format : le barème de l'édition (glossaire), une ligne par règle. */
export function Format({
  scoring,
  type,
}: {
  readonly scoring: ScoringRules;
  readonly type: EditionType;
}) {
  const { t, language } = useI18n();
  const form = usePluralForm();
  const signed = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    signDisplay: 'exceptZero',
  });
  return (
    <>
      <p className="ev-note">
        {t(isLeague(type) ? 'edition.format.intro.league' : 'edition.format.intro')}
      </p>
      <Block>
        <dl className="ev-scoring">
          {RULES.map((rule) => (
            <div key={rule}>
              <dt>{t(`edition.format.${rule}`)}</dt>
              <dd>
                {t(`edition.format.points.${form(scoring[rule])}`, {
                  n: signed.format(scoring[rule]),
                })}
              </dd>
            </div>
          ))}
        </dl>
      </Block>
    </>
  );
}
