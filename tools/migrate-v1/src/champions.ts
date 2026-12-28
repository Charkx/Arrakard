import { findChampion, type Role, type Side } from '@arrakis/backend/domain';

/** Un champion tel qu'il est écrit dans la base, et sa place. Jamais le joueur. */
export interface PlayedChampion {
  readonly champion: string;
  readonly edition: string;
  readonly matchNumber: number;
  readonly role: Role;
  readonly side: Side;
}

export interface ChampionsCheck {
  readonly total: number;
  /** Reconnus, mais écrits autrement que leur nom officiel. */
  readonly respelled: number;
  /** Ceux que la règle refuserait aujourd'hui, le plus fréquent d'abord. */
  readonly unknown: readonly {
    readonly champion: string;
    readonly places: readonly PlayedChampion[];
  }[];
}

/** Passe les champions de la base à la règle de la saisie (ADR 0071). */
export function checkChampions(played: readonly PlayedChampion[]): ChampionsCheck {
  const unknown = Map.groupBy(
    played.filter(({ champion }) => !findChampion(champion)),
    ({ champion }) => champion,
  );
  return {
    total: played.length,
    respelled: played.filter(({ champion }) => {
      const found = findChampion(champion);
      return found !== undefined && found.name !== champion;
    }).length,
    unknown: [...unknown]
      .map(([champion, places]) => ({ champion, places }))
      .sort((a, b) => b.places.length - a.places.length),
  };
}

/** Le résultat du contrôle, en texte. */
export function formatChampions({ total, respelled, unknown }: ChampionsCheck): string {
  const refused = unknown.reduce((count, { places }) => count + places.length, 0);
  return [
    `${String(total)} champion(s) lus.`,
    `${String(respelled)} reconnu(s), mais écrits autrement que leur nom officiel.`,
    refused === 0
      ? 'Aucun champion refusé par la règle.'
      : `${String(refused)} refusé(s) par la règle :`,
    ...unknown.flatMap(({ champion, places }) => [
      '',
      `« ${champion} » : ${String(places.length)} fois`,
      ...places.map(
        ({ edition, matchNumber, role, side }) =>
          `  - ${edition}, match ${String(matchNumber)}, ${role}, côté ${side}`,
      ),
    ]),
  ].join('\n');
}
