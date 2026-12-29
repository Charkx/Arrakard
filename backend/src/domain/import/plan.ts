import { mostFrequent } from '../counting.ts';
import { normalizeAlias } from '../identity/names.ts';
import { resolvePlayer, type Resolution } from '../identity/resolve.ts';
import type { MatchResult, Role } from '../performance.ts';
import type { SeriesDetails } from '../series/series.ts';
import {
  isTeamTag,
  nameOf,
  teamTagOf,
  type ImportAnalysis,
  type ImportContext,
} from './analyze.ts';
import type { StatsSheet } from './stats-sheet.ts';

export type NameDecision =
  { readonly kind: 'existing'; readonly playerId: string } | { readonly kind: 'new' };

/** Une équipe inconnue : la créer, l'ignorer, ou la relier à une équipe connue ou créée par cet import (un tag mal écrit). */
export type TeamDecision = 'create' | 'ignore' | { readonly linkTo: string };

/**
 * Choix de l'admin, indexés par clé de nom, tag d'équipe et identifiant de
 * joueur, et les matchs du fichier qu'il désigne comme finale.
 */
export interface ImportDecisions {
  readonly names: Readonly<Record<string, NameDecision>>;
  readonly unknownTeams: Readonly<Record<string, TeamDecision>>;
  readonly transfers: Readonly<Record<string, 'apply' | 'ignore'>>;
  /** Leurs numéros dans le fichier ; absent, aucun match n'est marqué (ADR 0047). */
  readonly finalMatches?: readonly number[] | undefined;
  /** Les séries qu'il compose ; absentes, aucun match n'en a (ADR 0074). */
  readonly series?: readonly ImportedSeries[] | undefined;
}

/** Une série composée à l'import : ses manches, par leurs numéros dans le fichier. */
export interface ImportedSeries extends SeriesDetails {
  readonly matches: readonly number[];
}

/** Les décisions d'un import qui n'a encore rien décidé. */
export const NO_DECISION: ImportDecisions = { names: {}, unknownTeams: {}, transfers: {} };

/** Les équipes inconnues que cet import crée. */
export const createdTeams = (
  { unknownTeams }: ImportAnalysis,
  decisions: ImportDecisions,
): readonly string[] =>
  unknownTeams.map((t) => t.teamTag).filter((tag) => decisions.unknownTeams[tag] === 'create');

/**
 * Ce que l'admin a décidé d'une équipe inconnue, ou undefined s'il lui reste à décider : un lien
 * vers une équipe qui n'est ni connue ni créée par cet import ne compte pas.
 */
export function teamDecisionOf(
  teamTag: string,
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): TeamDecision | undefined {
  if (!analysis.unknownTeams.some((t) => t.teamTag === teamTag)) return undefined;
  const decision = decisions.unknownTeams[teamTag];
  if (typeof decision !== 'object') return decision;
  const { linkTo } = decision;
  const linkable = isTeamTag(context, linkTo) || createdTeams(analysis, decisions).includes(linkTo);
  return linkable ? decision : undefined;
}

/**
 * L'équipe où vont les joueurs d'une équipe de la feuille : elle-même si elle
 * est connue ou créée, celle à laquelle l'admin l'a reliée, ou aucune (null)
 * si elle est ignorée ou pas encore décidée.
 */
function destinationOf(
  teamTag: string | null,
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): string | null {
  if (teamTag === null || isTeamTag(context, teamTag)) return teamTag;
  const decision = teamDecisionOf(teamTag, analysis, decisions, context);
  if (decision === 'create') return teamTag;
  if (decision === undefined || decision === 'ignore') return null;
  return decision.linkTo;
}

/**
 * Donne l'équipe que désigne un nom du fichier : celle à laquelle l'admin l'a relié, sinon celle
 * de son tag, quelle que soit sa casse d'une ligne à l'autre. Seule une équipe inconnue se relie.
 */
export function recordedTeams(
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): (team: string) => string {
  return (team) => {
    const tag = teamTagOf(analysis.teamTags, team);
    const decision = teamDecisionOf(tag, analysis, decisions, context);
    return typeof decision === 'object' ? decision.linkTo : tag;
  };
}

/** Un pseudo de la feuille, et à qui il correspond selon ce que l'admin a décidé des équipes. */
export interface ImportName {
  readonly nickname: string;
  /** Équipe principale (glossaire) ; null en In House. */
  readonly teamTag: string | null;
  readonly appearances: number;
  readonly resolution: Resolution;
}

/**
 * Les pseudos de la feuille, une fois les équipes reliées : un tag mal écrit compte avec les
 * matchs de la bonne équipe, qui départage aussi les homonymes.
 */
export function importNames(
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): readonly ImportName[] {
  const recordedTeam = recordedTeams(analysis, decisions, context);
  return analysis.names.map(({ nickname, appearances, gamesByTeam }) => {
    const games = new Map<string, number>();
    for (const [team, count] of gamesByTeam) {
      const recorded = recordedTeam(team);
      games.set(recorded, (games.get(recorded) ?? 0) + count);
    }
    const teamTag = games.size === 0 ? null : mostFrequent(games);
    const resolution = resolvePlayer(nickname, { teamTag }, context.players);
    return { nickname, teamTag, appearances, resolution };
  });
}

/** Un joueur connu, que la feuille montre dans une autre équipe que la sienne. */
export interface ImportTransfer {
  readonly playerId: string;
  readonly fromTeamTag: string;
  readonly toTeamTag: string;
}

/**
 * Les transferts que l'admin doit trancher, selon ce qu'il a décidé des
 * équipes inconnues : vers l'équipe créée ou reliée ; aucun vers une équipe
 * ignorée ou pas encore décidée, ni vers l'équipe où le joueur est déjà.
 */
export function transfersToDecide(
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): readonly ImportTransfer[] {
  return importNames(analysis, decisions, context).flatMap(({ resolution, teamTag }) => {
    if (resolution.kind !== 'matched') return [];
    const { playerId } = resolution;
    const fromTeamTag = context.players.find((p) => p.playerId === playerId)?.teamTag ?? null;
    const toTeamTag = destinationOf(teamTag, analysis, decisions, context);
    return fromTeamTag === null || toTeamTag === null || toTeamTag === fromTeamTag
      ? []
      : [{ playerId, fromTeamTag, toTeamTag }];
  });
}

export type PlayerRef =
  | { readonly kind: 'existing'; readonly playerId: string }
  | { readonly kind: 'new'; readonly key: string };

export interface PlannedPerformance {
  readonly player: PlayerRef;
  readonly team: string;
  readonly role: Role;
  readonly champion: string;
  readonly result: MatchResult;
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly gold: number;
}

export interface PlannedMatch {
  readonly matchNumber: number;
  readonly winnerTeam: string;
  readonly durationSeconds: number;
  readonly isFinal: boolean;
  readonly performances: readonly PlannedPerformance[];
}

/** Tout ce que la commande d'import doit écrire, sans plus rien à décider. */
export interface ImportPlan {
  readonly newPlayers: readonly { key: string; nickname: string; teamTag: string | null }[];
  readonly newAliases: readonly { playerId: string; alias: string }[];
  readonly newTeams: readonly string[];
  readonly transfers: readonly ImportTransfer[];
  readonly matches: readonly PlannedMatch[];
  readonly series: readonly ImportedSeries[];
}

export type ImportPlanResult =
  | { readonly ok: true; readonly plan: ImportPlan }
  | { readonly ok: false; readonly errors: readonly string[] };

/**
 * Applique les décisions de l'admin à l'analyse. Tout cas non résolu sans
 * décision est une erreur : rien n'est deviné en silence.
 */
export function planImport(
  sheet: StatsSheet,
  analysis: ImportAnalysis,
  decisions: ImportDecisions,
  context: ImportContext,
): ImportPlanResult {
  const errors: string[] = [];

  // 1. À qui correspond chaque nom.
  const refs = new Map<string, PlayerRef>();
  const names = importNames(analysis, decisions, context);
  for (const name of names) {
    const key = normalizeAlias(name.nickname);
    const ref = refFor(name, decisions.names[key], context, errors);
    if (ref) refs.set(key, ref);
  }

  // 2. Équipes inconnues.
  for (const { teamTag } of analysis.unknownTeams) {
    const decision = decisions.unknownTeams[teamTag];
    if (decision === undefined) {
      errors.push(
        `Décision manquante pour l’équipe « ${teamTag} » : aucune équipe connue ne porte ce tag.`,
      );
    } else if (
      typeof decision === 'object' &&
      teamDecisionOf(teamTag, analysis, decisions, context) === undefined
    ) {
      errors.push(`L’équipe « ${decision.linkTo} » n’existe pas (pour « ${teamTag} »).`);
    }
  }
  const newTeams = createdTeams(analysis, decisions);

  // 3. Transferts, pour les joueurs toujours rattachés après décisions.
  const stillMatched = new Set(
    [...refs.values()].flatMap((r) => (r.kind === 'existing' ? [r.playerId] : [])),
  );
  const transfers = transfersToDecide(analysis, decisions, context).filter((t) =>
    stillMatched.has(t.playerId),
  );
  for (const { playerId, fromTeamTag, toTeamTag } of transfers) {
    if (decisions.transfers[playerId] === undefined) {
      // Un transfert vient toujours d'un nom rattaché à ce joueur (`transfersToDecide`).
      const nickname =
        names.find(
          ({ resolution }) => resolution.kind === 'matched' && resolution.playerId === playerId,
        )?.nickname ?? playerId;
      errors.push(
        `Décision manquante pour le transfert de « ${nickname} » (${fromTeamTag} → ${toTeamTag}).`,
      );
    }
  }

  // 4. La finale : des matchs du fichier.
  const finalMatches = new Set(decisions.finalMatches);
  for (const matchNumber of finalMatches) {
    if (!sheet.matches.some((m) => m.matchNumber === matchNumber)) {
      errors.push(`Le match ${matchNumber}, désigné comme finale, n’est pas dans le fichier.`);
    }
  }

  // 5. Les séries : des matchs du fichier, chacun dans une seule. La grande finale est la finale.
  const series = decisions.series ?? [];
  if (series.filter(({ round }) => round === 'grandFinal').length > 1) {
    errors.push('Une édition n’a qu’une grande finale.');
  }
  const inSeries = new Set<number>();
  for (const { matches, round } of series) {
    for (const matchNumber of matches) {
      if (!sheet.matches.some((m) => m.matchNumber === matchNumber)) {
        errors.push(`Le match ${matchNumber}, mis dans une série, n’est pas dans le fichier.`);
      }
      if (inSeries.has(matchNumber)) errors.push(`Le match ${matchNumber} est dans deux séries.`);
      inSeries.add(matchNumber);
      if (round === 'grandFinal') finalMatches.add(matchNumber);
      else if (finalMatches.has(matchNumber)) {
        errors.push(
          `Le match ${matchNumber} est désigné comme finale, mais sa série n’est pas la grande finale.`,
        );
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const linkedTeam = recordedTeams(analysis, decisions, context);

  return {
    ok: true,
    plan: {
      newPlayers: names.flatMap((name) => {
        const key = normalizeAlias(name.nickname);
        return refs.get(key)?.kind === 'new'
          ? [
              {
                key,
                nickname: name.nickname,
                teamTag: destinationOf(name.teamTag, analysis, decisions, context),
              },
            ]
          : [];
      }),
      newAliases: [...refs].flatMap(([alias, ref]) => {
        if (ref.kind !== 'existing') return [];
        const known = context.players.find((p) => p.playerId === ref.playerId)?.aliases ?? [];
        return known.some((a) => normalizeAlias(a) === alias)
          ? []
          : [{ playerId: ref.playerId, alias }];
      }),
      newTeams,
      transfers: transfers.filter((t) => decisions.transfers[t.playerId] === 'apply'),
      series,
      matches: sheet.matches.map((match) => ({
        matchNumber: match.matchNumber,
        winnerTeam: linkedTeam(match.winnerTeam),
        durationSeconds: match.durationSeconds,
        isFinal: finalMatches.has(match.matchNumber),
        performances: match.lines.flatMap((line) =>
          line.sides.map((side) => {
            const { key } = nameOf(side, analysis.teamTags, context);
            const player = refs.get(key);
            // Impossible si l'analyse vient de cette feuille : chaque nom a une référence.
            if (player === undefined) throw new Error(`Nom absent de l'analyse : « ${key} ».`);
            return {
              player,
              team: linkedTeam(side.team),
              role: line.role,
              champion: side.champion,
              result: side.result,
              kills: side.kills,
              deaths: side.deaths,
              assists: side.assists,
              gold: side.gold,
            };
          }),
        ),
      })),
    },
  };
}

function refFor(
  name: ImportName,
  decision: NameDecision | undefined,
  context: ImportContext,
  errors: string[],
): PlayerRef | undefined {
  if (decision === undefined) {
    if (name.resolution.kind === 'matched') {
      return { kind: 'existing', playerId: name.resolution.playerId };
    }
    const why =
      name.resolution.kind === 'ambiguous'
        ? 'plusieurs joueurs portent ce pseudo'
        : 'aucun joueur connu ne porte ce pseudo';
    errors.push(`Décision manquante pour le joueur « ${name.nickname} » : ${why}.`);
    return undefined;
  }
  if (decision.kind === 'new') return { kind: 'new', key: normalizeAlias(name.nickname) };
  if (!context.players.some((p) => p.playerId === decision.playerId)) {
    errors.push(`Le joueur « ${decision.playerId} » n’existe pas (pour « ${name.nickname} »).`);
    return undefined;
  }
  return { kind: 'existing', playerId: decision.playerId };
}
