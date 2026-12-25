import { editionStatus, parisTime, type LiveStream } from '@arrakis/backend/domain';
import { useEffect, useState } from 'react';
import { useDataSource } from '../../data/DataContext.tsx';
import { leftToPlay } from '../../shared/scheduled-matches.ts';
import type { HomeAgenda, HomeData, HomeEdition } from './home.ts';

const TWO_MINUTES = 2 * 60 * 1000;

/** Ce qu'on sait du direct après une réponse, ou un échec. */
interface Known {
  readonly live: readonly LiveStream[];
  readonly failed: boolean;
  /** Le direct a été retiré par des échecs : il est peut-être encore en cours. */
  readonly lost: boolean;
}

/**
 * Les chaînes suivies en direct, dans l'ordre ; aucune hors direct, ou si on n'a pas pu le savoir
 * (ADR 0059). La question part à l'ouverture. Elle est reposée deux minutes après chaque
 * réponse, onglet visible, pendant un direct ou si `streamedToday`. Pendant un direct, un
 * échec isolé ne change rien : la vidéo ouverte continue. Un second de suite le retire, et la
 * question continue jusqu'à la fin de la panne.
 */
export function useLive(streamedToday: boolean): readonly LiveStream[] {
  const source = useDataSource();
  // Un nouvel objet à chaque réponse : c'est lui qui lance l'attente suivante.
  const [known, setKnown] = useState<Known | null>(null);
  const [askCount, setAskCount] = useState(0);

  useEffect(() => {
    let current = true;
    source.loadLiveStatus().then(
      (live) => {
        if (current) setKnown({ live, failed: false, lost: false });
      },
      () => {
        if (!current) return;
        setKnown((before) => {
          if (before === null) return { live: [], failed: true, lost: false };
          if (!before.failed) return { ...before, failed: true };
          return { live: [], failed: true, lost: before.lost || before.live.length > 0 };
        });
      },
    );
    return () => {
      current = false;
    };
  }, [source, askCount]);

  const live = known?.live ?? [];
  const repeats = live.length > 0 || streamedToday || known?.lost === true;
  useEffect(() => {
    if (known === null || !repeats) return;
    let due = false;
    const askIfDue = () => {
      if (!due || document.visibilityState !== 'visible') return;
      due = false;
      setAskCount((n) => n + 1);
    };
    const timer = setTimeout(() => {
      due = true;
      askIfDue();
    }, TWO_MINUTES);
    document.addEventListener('visibilitychange', askIfDue);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', askIfDue);
    };
  }, [known, repeats]);

  return live;
}

/**
 * Les éditions diffusées qui ont lieu au jour `today` (AAAA-MM-JJ). Une ligue dure plusieurs
 * semaines : ses jours sont ceux de ses matchs encore à jouer (ADR 0062).
 */
export const streamedOn = (
  { editions, scheduledMatches }: Pick<HomeData, 'editions' | 'scheduledMatches'>,
  today: string,
): readonly HomeEdition[] =>
  editions.filter(
    ({ editionId, streamed, date }) =>
      streamed &&
      (date === today ||
        leftToPlay(scheduledMatches).some(
          (match) => match.editionId === editionId && parisTime(match.startsAt).date === today,
        )),
  );

/** L'agenda pendant un direct : la prochaine édition, qui a laissé l'en-tête, passe en tête. */
export function agendaWithNext(
  { ongoing, following }: HomeAgenda,
  nextEdition: HomeEdition | null,
  today: string,
): HomeAgenda {
  if (nextEdition === null) return { ongoing, following };
  return editionStatus(nextEdition, today) === 'ongoing'
    ? { ongoing: [nextEdition, ...ongoing], following }
    : { ongoing, following: [nextEdition, ...following] };
}
