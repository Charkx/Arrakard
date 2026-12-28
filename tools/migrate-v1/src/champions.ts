import { findChampion, type Role, type Side } from '@arrakis/backend/domain';

/** Un champion tel qu'il est écrit dans la base, et sa place. Jamais le joueur. */
export interface PlayedChampion {
  readonly champion: string;
  readonly edition: string;
  readonly matchNumber: number;
  readonly role: Role;
  readonly side: Side;
}

/** Une façon d'écrire un champion, et toutes ses places. */
export interface WrittenChampion {
  readonly champion: string;
  readonly places: readonly PlayedChampion[];
}

/** Chaque liste va du plus fréquent au moins fréquent. */
export interface ChampionsCheck {
  readonly total: number;
  /** Reconnus, mais écrits autrement que leur nom officiel. */
  readonly respelled: readonly WrittenChampion[];
  /** Ceux que la règle refuserait aujourd'hui. */
  readonly unknown: readonly WrittenChampion[];
}

/** Passe les champions de la base à la règle de la saisie (ADR 0071). */
export function checkChampions(played: readonly PlayedChampion[]): ChampionsCheck {
  const written = [...Map.groupBy(played, ({ champion }) => champion)]
    .map(([champion, places]) => ({ champion, places }))
    .sort((a, b) => b.places.length - a.places.length);
  return {
    total: played.length,
    respelled: written.filter(({ champion }) => {
      const found = findChampion(champion);
      return found !== undefined && found.name !== champion;
    }),
    unknown: written.filter(({ champion }) => !findChampion(champion)),
  };
}

const placesCount = (written: readonly WrittenChampion[]): number =>
  written.reduce((count, { places }) => count + places.length, 0);

const describeWritten = ({ champion, places }: WrittenChampion): string[] => [
  '',
  `« ${champion} » : ${String(places.length)} fois`,
  ...places.map(
    ({ edition, matchNumber, role, side }) =>
      `  - ${edition}, match ${String(matchNumber)}, ${role}, côté ${side}`,
  ),
];

/** Le résultat du contrôle, en texte. */
export function formatChampions({ total, respelled, unknown }: ChampionsCheck): string {
  return [
    `${String(total)} champion(s) lus.`,
    '',
    unknown.length === 0
      ? 'Aucun champion refusé par la règle.'
      : `${String(placesCount(unknown))} refusé(s) par la règle :`,
    ...unknown.flatMap(describeWritten),
    '',
    respelled.length === 0
      ? 'Tous les autres portent leur nom officiel.'
      : `${String(placesCount(respelled))} reconnu(s), mais écrits autrement que leur nom officiel :`,
    ...respelled.flatMap(describeWritten),
  ].join('\n');
}
