import type {
  ComparisonKind,
  ComparisonLine,
  PlayerComparison,
  SharedGames,
} from '@arrakis/backend/domain';
import type { ReactNode } from 'react';
import { useI18n, useOneDecimal, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { ModuleTitle } from '../../shared/layout/Titles.tsx';

/** Les pseudos des deux joueurs, dans l'ordre de l'adresse. */
type Names = readonly [string, string];

const SIDES = [0, 1] as const;

/** La phrase qui résume : qui est devant, et sur combien de points. */
export function ComparisonSummary({
  comparison: { ahead, linesAhead },
  names,
}: {
  readonly comparison: PlayerComparison;
  readonly names: Names;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  if (ahead === null) return t(`compare.tie.${plural(linesAhead[0])}`, { n: linesAhead[0] });
  const behind = ahead === 0 ? 1 : 0;
  const n = linesAhead[ahead];
  return (
    <>
      <strong>{names[ahead]}</strong>{' '}
      {t(`compare.ahead.${plural(n)}`, { n, other: names[behind], m: linesAhead[behind] })}
    </>
  );
}

const ONE_DECIMAL: readonly ComparisonKind[] = ['kda', 'killsPerGame', 'assistsPerGame'];

/** Écrit un chiffre comme le domaine l'a arrondi ; null reste un chiffre qui manque. */
function useFigureText() {
  const { language } = useI18n();
  const oneDecimal = useOneDecimal();
  const percent = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  });
  return (kind: ComparisonKind, value: number): string => {
    if (kind === 'winrate') return percent.format(value / 100);
    return ONE_DECIMAL.includes(kind) ? oneDecimal(value) : String(value);
  };
}

/** Une ligne par chiffre. Le dessin est pour l'œil ; un lecteur d'écran lit une phrase. */
export function ComparisonLines({
  comparison: { lines },
  names,
}: {
  readonly comparison: PlayerComparison;
  readonly names: Names;
}) {
  const { t } = useI18n();
  const write = useFigureText();
  const outcome = ({ values, ahead }: ComparisonLine): string => {
    if (ahead !== null) return ` ${t('compare.line.ahead', { name: names[ahead] })}`;
    return values.includes(null) ? '' : ` ${t('compare.line.tie')}`;
  };
  return (
    <ul className="cp-lines" aria-label={t('compare.lines')}>
      {lines.map((line) => {
        const { kind, values, ahead } = line;
        const label = t(`compare.kind.${kind}`);
        const longest = Math.max(...values.map((value) => value ?? 0)) || 1;
        const texts = values.map((value) => (value === null ? null : write(kind, value)));
        const spoken = {
          label,
          a: names[0],
          valueA: texts[0] ?? t('compare.missing'),
          b: names[1],
          valueB: texts[1] ?? t('compare.missing'),
        };
        return (
          <li key={kind}>
            <span className="sr-only">
              {t('compare.line', spoken)}
              {outcome(line)}
            </span>
            <span className="cp-line" aria-hidden="true">
              {SIDES.map((side) => (
                <span
                  key={side}
                  className={`cp-side cp-side--${side === 0 ? 'a' : 'b'}${ahead === side ? ' cp-side--ahead' : ''}`}
                >
                  <b>{texts[side] ?? '—'}</b>
                  {ahead === side && <i className="cp-sign" />}
                  <span className="cp-bar">
                    <i style={{ width: `${String(((values[side] ?? 0) / longest) * 100)}%` }} />
                  </span>
                </span>
              ))}
              <span className="cp-label">{label}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Leurs parties communes (glossaire). */
export function SharedGamesBlocks({
  shared: { against, together },
  names,
}: {
  readonly shared: SharedGames;
  readonly names: Names;
}) {
  const { t } = useI18n();
  const plural = usePluralForm();
  return (
    <div className="cp-shared">
      <SharedBlock title={t('compare.against')}>
        {against.games === 0 ? (
          <p>{t('compare.against.never')}</p>
        ) : (
          <>
            <p className="cp-games">
              {t(`history.games.${plural(against.games)}`, { n: against.games })}
            </p>
            <dl>
              {SIDES.map((side) => (
                <div key={side}>
                  <dt>{t('compare.against.wins', { name: names[side] })}</dt>
                  <dd>{against.wins[side]}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </SharedBlock>
      <SharedBlock title={t('compare.together')}>
        {together.games === 0 ? (
          <p>{t('compare.together.never')}</p>
        ) : (
          <>
            <p className="cp-games">
              {t(`compare.together.games.${plural(together.games)}`, { n: together.games })}
            </p>
            <dl>
              <div>
                <dt>{t('compare.together.record')}</dt>
                <dd>{t('history.record', { w: together.wins, l: together.losses })}</dd>
              </div>
            </dl>
          </>
        )}
      </SharedBlock>
    </div>
  );
}

function SharedBlock({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <Block>
        <ModuleTitle level={2}>{title}</ModuleTitle>
        {children}
      </Block>
    </section>
  );
}
