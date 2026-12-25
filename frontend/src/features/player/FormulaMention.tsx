import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { formulaName } from '../../shared/formula.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';

const loadFormulaNumber = (source: DataSource) => source.loadFormulaNumber();

/** La formule qui donne la note, et le lien vers ses changements ; rien si elle ne se lit pas. */
export function FormulaMention() {
  const { t } = useI18n();
  const loaded = useLoaded(loadFormulaNumber, null);
  if (loaded.status !== 'ready') return null;
  return (
    <p className="pp-formula">
      {t('position.formula', { formula: formulaName(loaded.data) })} ·{' '}
      <Link to="/patch-notes">{t('position.patchNotes')}</Link>
    </p>
  );
}
