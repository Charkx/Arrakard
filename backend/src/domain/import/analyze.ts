import { countBy, mostFrequent } from '../counting.ts';
import { compareNames, normalizeAlias, splitTeamTag } from '../identity/names.ts';
import { resolvePlayer, type DirectoryPlayer, type Resolution } from '../identity/resolve.ts';
import { teamKey } from '../match/entry.ts';
import type { StatsSheet } from './stats-sheet.ts';

export type RosterStatus = 'starter' | 'sub' | 'coach';

/** Un joueur connu, avec ce dont l'analyse d'import a besoin. */
export interface ImportPlayer extends DirectoryPlayer {
  /** Son statut dans son équipe actuelle ; null s'il est sans équipe. */
  readonly status: RosterStatus | null;
}

export interface ImportContext {
  readonly players: readonly ImportPlayer[];
  readonly knownTeamTags: readonly string[];
  /**
   * true pour une ligue ou un tournoi : les équipes de la feuille sont des
   * rosters. false pour un In House : ce sont des équipes éphémères.
   */
  readonly teamsAreRosters: boolean;
}

/** Un pseudo distinct de la feuille, et à qui il correspond. */
export interface ImportName {
  readonly nickname: string;
  /** Équipe la plus fréquente du joueur dans la feuille ; null en In House. */
  readonly teamTag: string | null;
  /** Ses matchs pour chaque équipe, par tag ; vide en In House. */
  readonly gamesByTeam: ReadonlyMap<string, number>;
  readonly appearances: number;
  readonly resolution: Resolution;
}

export interface ImportAnalysis {
  readonly names: readonly ImportName[];
  /** Le tag que désigne chaque nom d'équipe de la feuille, casse ignorée ; vide en In House. */
  readonly teamTags: ReadonlyMap<string, string>;
  readonly unknownTeams: readonly {
    readonly teamTag: string;
    readonly nicknames: readonly string[];
  }[];
  readonly transfers: readonly {
    readonly playerId: string;
    readonly fromTeamTag: string;
    readonly toTeamTag: string;
  }[];
  readonly affectedRosters: readonly {
    readonly teamTag: string;
    readonly leavingStarterIds: readonly string[];
    readonly startersAfter: number;
  }[];
}

/**
 * Ce que l'import changerait : à qui correspond chaque pseudo, quelles équipes
 * sont inconnues, quels joueurs changent d'équipe. Rien n'est décidé ici :
 * l'admin tranche ensuite.
 */
export function analyzeImport(sheet: StatsSheet, context: ImportContext): ImportAnalysis {
  const teamTags = context.teamsAreRosters
    ? collectTeamTags(sheet, context.knownTeamTags)
    : new Map<string, string>();
  const names = collectNames(sheet, teamTags, context).map((name): ImportName => ({
    ...name,
    resolution: resolvePlayer(name.nickname, { teamTag: name.teamTag }, context.players),
  }));

  if (!context.teamsAreRosters) {
    return { names, teamTags, unknownTeams: [], transfers: [], affectedRosters: [] };
  }

  const transfers = detectTransfers(names, context.players);
  return {
    names,
    teamTags,
    unknownTeams: detectUnknownTeams(sheet, names, teamTags, context.knownTeamTags),
    transfers,
    affectedRosters: detectAffectedRosters(transfers, context.players),
  };
}

/**
 * Pseudo d'une performance de la feuille, et sa clé (graphie normalisée) qui
 * identifie un nom dans l'analyse et dans les décisions de l'admin. Le préfixe retiré est une
 * équipe connue ou écrite dans la feuille, ou celle de la ligne quelle que soit sa casse.
 */
export function nameOf(
  side: { readonly rawName: string; readonly team: string },
  teamTags: ImportAnalysis['teamTags'],
  knownTeamTags: readonly string[],
): { nickname: string; key: string } {
  const [prefix = ''] = side.rawName.trim().split(/\s/);
  const isTeam =
    knownTeamTags.includes(prefix) ||
    teamTags.has(prefix) ||
    teamKey(prefix) === teamKey(side.team);
  const { nickname } = splitTeamTag(side.rawName, new Set(isTeam ? [prefix] : []));
  return { nickname, key: normalizeAlias(nickname) };
}

interface NameAccumulator {
  nickname: string;
  appearances: number;
  teams: Map<string, number>;
}

function collectNames(
  sheet: StatsSheet,
  teamTags: ReadonlyMap<string, string>,
  context: ImportContext,
): Omit<ImportName, 'resolution'>[] {
  const byAlias = new Map<string, NameAccumulator>();

  for (const match of sheet.matches) {
    for (const line of match.lines) {
      for (const side of line.sides) {
        const { nickname, key: alias } = nameOf(side, teamTags, context.knownTeamTags);
        const acc = byAlias.get(alias) ?? {
          nickname,
          appearances: 0,
          teams: new Map<string, number>(),
        };
        byAlias.set(alias, acc);
        acc.appearances += 1;
        const team = teamTagOf(teamTags, side.team);
        acc.teams.set(team, (acc.teams.get(team) ?? 0) + 1);
      }
    }
  }

  return [...byAlias.values()].map((acc) => ({
    nickname: acc.nickname,
    teamTag: context.teamsAreRosters ? mostFrequent(acc.teams) : null,
    gamesByTeam: context.teamsAreRosters ? acc.teams : new Map<string, number>(),
    appearances: acc.appearances,
  }));
}

/**
 * Le tag que désigne chaque nom d'équipe écrit dans la feuille, vainqueurs compris : celui de
 * l'équipe connue, sinon la graphie la plus fréquente. La casse ne distingue pas deux équipes.
 */
function collectTeamTags(
  sheet: StatsSheet,
  knownTeamTags: readonly string[],
): ReadonlyMap<string, string> {
  const written = countBy([
    ...sheet.matches.flatMap((m) => m.lines.flatMap((line) => line.sides.map((s) => s.team))),
    ...sheet.matches.map((m) => m.winnerTeam),
  ]);
  const tagOf = (team: string): string => {
    if (knownTeamTags.includes(team)) return team;
    const isSameTeam = (other: string) => teamKey(other) === teamKey(team);
    return (
      knownTeamTags.find(isSameTeam) ??
      mostFrequent(new Map([...written].filter(([other]) => isSameTeam(other))))
    );
  };
  return new Map([...written.keys()].map((team) => [team, tagOf(team)]));
}

/** Le tag que désigne un nom d'équipe de la feuille ; le nom lui-même en In House. */
export const teamTagOf = (teamTags: ImportAnalysis['teamTags'], team: string): string =>
  teamTags.get(team) ?? team;

/** Toute équipe de la feuille qu'aucun tag connu ne désigne, même écrite dans un seul match, avec ses joueurs. */
function detectUnknownTeams(
  sheet: StatsSheet,
  names: readonly ImportName[],
  teamTags: ReadonlyMap<string, string>,
  knownTeamTags: readonly string[],
): ImportAnalysis['unknownTeams'] {
  const nicknameByKey = new Map(names.map((n) => [normalizeAlias(n.nickname), n.nickname]));
  const nicknamesByTeam = new Map<string, Set<string>>();
  for (const side of sheet.matches.flatMap((m) => m.lines.flatMap((line) => line.sides))) {
    const tag = teamTagOf(teamTags, side.team);
    // Sans nom d'équipe, il n'y a rien à créer ni à relier : l'enregistrement refusera le match.
    if (teamKey(tag) === '' || knownTeamTags.includes(tag)) continue;
    const { nickname, key } = nameOf(side, teamTags, knownTeamTags);
    const nicknames = nicknamesByTeam.get(tag) ?? new Set<string>();
    nicknamesByTeam.set(tag, nicknames.add(nicknameByKey.get(key) ?? nickname));
  }
  return [...nicknamesByTeam].map(([teamTag, nicknames]) => ({
    teamTag,
    nicknames: [...nicknames].sort(compareNames),
  }));
}

/** Les joueurs connus que ces équipes principales feraient changer d'équipe. */
export function detectTransfers(
  names: readonly Pick<ImportName, 'resolution' | 'teamTag'>[],
  players: readonly ImportPlayer[],
): ImportAnalysis['transfers'] {
  return names.flatMap(({ resolution, teamTag }) => {
    if (resolution.kind !== 'matched' || teamTag === null) return [];
    const current = players.find((p) => p.playerId === resolution.playerId)?.teamTag ?? null;
    return current === null || current === teamTag
      ? []
      : [{ playerId: resolution.playerId, fromTeamTag: current, toTeamTag: teamTag }];
  });
}

function detectAffectedRosters(
  transfers: ImportAnalysis['transfers'],
  players: readonly ImportPlayer[],
) {
  const isActiveStarter = (p: ImportPlayer) => p.status === 'starter' && !p.archived;
  const leavingByTeam = new Map<string, string[]>();
  for (const { playerId, fromTeamTag } of transfers) {
    const player = players.find((p) => p.playerId === playerId);
    if (player === undefined || !isActiveStarter(player)) continue;
    leavingByTeam.set(fromTeamTag, [...(leavingByTeam.get(fromTeamTag) ?? []), playerId]);
  }
  return [...leavingByTeam].map(([teamTag, leavingStarterIds]) => ({
    teamTag,
    leavingStarterIds,
    startersAfter:
      players.filter((p) => p.teamTag === teamTag && isActiveStarter(p)).length -
      leavingStarterIds.length,
  }));
}
