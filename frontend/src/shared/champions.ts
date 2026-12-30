import { findChampion } from '@arrakis/backend/domain';

/**
 * L'icône d'un champion, servie par Data Dragon (le service d'images de Riot), comme en v1. La
 * liste des champions et leur nom officiel sont dans le domaine (ADR 0071).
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

export function championIconUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${championImageId(name)}.png`;
}

/** La grande illustration d'un champion. Son adresse n'a pas de version. */
export function championSplashUrl(name: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${championImageId(name)}_0.jpg`;
}
