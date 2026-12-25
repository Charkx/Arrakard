import { editionStatus, parisTime, type LiveStream } from '@arrakis/backend/domain';
import { useEffect, useState } from 'react';
import { useDataSource } from '../../data/DataContext.tsx';
import type { HomeAgenda, HomeData, HomeEdition } from './home.ts';

const TWO_MINUTES = 2 * 60 * 1000;

/** Ce qu'on sait du direct après une réponse, ou un échec. */
interface Known {
  readonly live: LiveStream | null;
  readonly failed: boolean;
}

/**
 * La chaîne en direct que montre l'accueil ; null hors direct, ou si on n'a pas pu le savoir
 * (ADR 0059). La question part à l'ouverture. Elle est reposée deux minutes après chaque
 * réponse, onglet visible, pendant un direct ou si `streamedToday`. Pendant un direct, un
 * échec isolé ne change rien : la vidéo ouverte continue. Un second de suite le retire.
 */
export function useLive(streamedToday: boolean): LiveStream | null {
  const source = useDataSource();
  // Un nouvel objet à chaque réponse : c'est lui qui lance l'attente suivante.
  const [known, setKnown] = useState<Known | null>(null);
  const [question, setQuestion] = useState(0);

  useEffect(() => {
    let current = true;
    source.loadLiveStatus().then(
      (live) => {
        if (current) setKnown({ live, failed: false });
      },
      () => {
        if (!current) return;
        setKnown((before) => ({
          live: before === null || before.failed ? null : before.live,
          failed: true,
        }));
      },
    );
    return () => {
      current = false;
    };
  }, [source, question]);

  const live = known?.live ?? null;
  const repeats = live !== null || streamedToday;
  useEffect(() => {
    if (known === null || !repeats) return;
    let due = false;
    const askIfDue = () => {
      if (!due || document.visibilityState !== 'visible') return;
      due = false;
      setQuestion((n) => n + 1);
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
 * Une édition diffusée a-t-elle lieu au jour `today` (AAAA-MM-JJ) ? Une ligue dure plusieurs
 * semaines : ses jours sont ceux de ses matchs à venir (ADR 0062).
 */
export const isStreamedToday = (
  { editions, scheduledMatches }: Pick<HomeData, 'editions' | 'scheduledMatches'>,
  today: string,
): boolean =>
  editions.some(
    ({ editionId, streamed, date }) =>
      streamed &&
      (date === today ||
        scheduledMatches.some(
          (match) => match.editionId === editionId && parisTime(match.startsAt).date === today,
        )),
  );

/** L'édition qui est sans doute à l'antenne : la seule diffusée en cours ; null s'il y en a plusieurs. */
export function editionOnAir(editions: readonly HomeEdition[], today: string): HomeEdition | null {
  const [first, ...others] = editions.filter(
    (edition) => edition.streamed && editionStatus(edition, today) === 'ongoing',
  );
  return first !== undefined && others.length === 0 ? first : null;
}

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
