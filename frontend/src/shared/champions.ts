import { findChampion } from '@arrakis/backend/domain';

/**
 * L'affichage d'un champion : son nom et son icône, servie par Data Dragon (le service d'images
 * de Riot), comme en v1. La liste des champions est dans le domaine (ADR 0071). Un ancien nom
 * qu'elle ne connaît pas s'affiche tel qu'il est écrit.
 */

/**
 * Version des images : celle de la liste du domaine. Une version plus ancienne n'a pas les
 * derniers champions. En changer : docs/operations/ajouter-un-champion.md.
 */
const DDRAGON_VERSION = '16.24.1';

/** L'identifiant Data Dragon d'un champion ; hors de la liste, le nom sans espaces ni ponctuation. */
export function championImageId(name: string): string {
  return (
    findChampion(name)?.imageId ??
    name.replace(/['\s.\-&]/g, '').replace(/^./, (c) => c.toUpperCase())
  );
}

/** Le nom d'un champion comme le jeu l'écrit : « KSante » devient « K'Sante ». */
export function championName(name: string): string {
  return findChampion(name)?.name ?? name;
}

export function championIconUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${championImageId(name)}.png`;
}
