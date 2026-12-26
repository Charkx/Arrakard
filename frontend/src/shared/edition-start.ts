import { parisInstant, parisTime } from '@arrakis/backend/domain';
import { useEffect, useReducer } from 'react';
import { useI18n } from './i18n/i18n.tsx';
import { daysUntil, todayInParis } from './today.ts';

/** Quand une édition commence : son jour (AAAA-MM-JJ), et son heure de début à Paris (HH:MM) si on la connaît. */
export interface EditionStart {
  readonly date: string;
  readonly startTime: string | null;
}

export interface TimeLeft {
  readonly unit: 'days' | 'hours' | 'minutes';
  readonly count: number;
}

const MINUTE = 60 * 1000;

/**
 * Le temps avant une édition : en jours, puis, le jour même et avant son heure de début, en
 * heures entières et enfin en minutes. Zéro jour veut dire « aujourd'hui ».
 */
export function timeLeft({ date, startTime }: EditionStart, now: Date = new Date()): TimeLeft {
  const today = todayInParis(now);
  if (startTime !== null && date === today) {
    const minutes = Math.ceil((Date.parse(parisInstant(date, startTime)) - now.getTime()) / MINUTE);
    if (minutes >= 60) return { unit: 'hours', count: Math.floor(minutes / 60) };
    if (minutes > 0) return { unit: 'minutes', count: minutes };
  }
  return { unit: 'days', count: Math.max(0, daysUntil(date, today)) };
}

/**
 * Affiche de nouveau le composant à chaque minute de l'horloge, si `active`. À poser dans la page
 * entière : à minuit, le statut et les inscriptions changent en même temps que le compte à rebours.
 */
export function useEveryMinute(active: boolean): void {
  const [, showAgain] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(
        () => {
          showAgain();
          wait();
        },
        MINUTE - (Date.now() % MINUTE),
      );
    };
    wait();
    return () => {
      clearTimeout(timer);
    };
  }, [active]);
}

/**
 * Écrit l'heure de début d'une édition : « 21:00 », ou « 21:00 (heure de Paris) » si l'horloge
 * du visiteur en montre une autre à cet instant. Null sans heure, ou si son jour est passé.
 */
export function useStartTimeText(today: string): (edition: EditionStart) => string | null {
  const { t } = useI18n();
  return ({ date, startTime }) => {
    if (startTime === null || date < today) return null;
    const instant = parisInstant(date, startTime);
    const here = new Date(instant);
    const [hours, minutes] = parisTime(instant).time.split(':').map(Number);
    const sameClock = here.getHours() === hours && here.getMinutes() === minutes;
    return sameClock ? startTime : t('edition.parisTime', { time: startTime });
  };
}
