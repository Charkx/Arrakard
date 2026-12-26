import { timeLeft, useEveryMinute, type EditionStart } from '../edition-start.ts';
import { useI18n } from '../i18n/i18n.tsx';

/** Le compte à rebours d'une édition ; il avance tout seul si elle a une heure de début. */
export function Countdown({
  edition,
  className,
}: {
  readonly edition: EditionStart;
  readonly className?: string;
}) {
  const { t } = useI18n();
  useEveryMinute(edition.startTime !== null);
  const { unit, count } = timeLeft(edition);
  return (
    <p className={className}>
      {unit === 'days' && count === 0
        ? t('edition.countdown.today')
        : t(`edition.countdown.${unit}.${count === 1 ? 'one' : 'other'}`, { n: count })}
    </p>
  );
}
