import { timeLeft, type EditionStart } from '../edition-start.ts';
import { useI18n } from '../i18n/i18n.tsx';

/** Le compte à rebours d'une édition ; la page l'affiche de nouveau à chaque minute (`useEveryMinute`). */
export function Countdown({
  edition,
  className,
}: {
  readonly edition: EditionStart;
  readonly className?: string;
}) {
  const { t } = useI18n();
  const { unit, count } = timeLeft(edition);
  return (
    <p className={className}>
      {unit === 'days' && count === 0
        ? t('edition.countdown.today')
        : t(`edition.countdown.${unit}.${count === 1 ? 'one' : 'other'}`, { n: count })}
    </p>
  );
}
