import { mostFrequent } from '../counting.ts';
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
  readonly appearances: number;
  readonly resolution: Resolution;
}

export interface ImportAnalysis {
  readonly names: readonly ImportName[];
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
  const names = collectNames(sheet, context).map(({ nickname, teamTag, appearances }) => ({
    nickname,
    teamTag,
    appearances,
    resolution: resolvePlayer(nickname, { teamTag }, context.players),
  }));

  if (!context.teamsAreRosters) {
    return { names, unknownTeams: [], transfers: [], affectedRosters: [] };
  }

  const transfers = detectTransfers(names, context.players);
  return {
    names,
    unknownTeams: detectUnknownTeams(sheet, names, context.knownTeamTags),
    transfers,
    affectedRosters: detectAffectedRosters(transfers, context.players),
  };
}

/**
 * Pseudo d'une performance de la feuille, et sa clé (graphie normalisée) qui
 * identifie un nom dans l'analyse et dans les décisions de l'admin.
 */
export function nameOf(
  side: { readonly rawName: string; readonly team: string },
  knownTeamTags: readonly string[],
): { nickname: string; key: string } {
  const { nickname } = splitTeamTag(side.rawName, new Set([...knownTeamTags, side.team]));
  return { nickname, key: normalizeAlias(nickname) };
}

interface NameAccumulator {
  nickname: string;
  appearances: number;
  teams: Map<string, number>;
}

function collectNames(
  sheet: StatsSheet,
  context: ImportContext,
): { nickname: string; teamTag: string | null; appearances: number }[] {
  const byAlias = new Map<string, NameAccumulator>();

  for (const match of sheet.matches) {
    for (const line of match.lines) {
      for (const side of line.sides) {
        const { nickname, key: alias } = nameOf(side, context.knownTeamTags);
        const acc = byAlias.get(alias) ?? {
          nickname,
          appearances: 0,
          teams: new Map<string, number>(),
        };
        byAlias.set(alias, acc);
        acc.appearances += 1;
        acc.teams.set(side.team, (acc.teams.get(side.team) ?? 0) + 1);
      }
    }
  }

  return [...byAlias.values()].map((acc) => ({
    nickname: acc.nickname,
    teamTag: context.teamsAreRosters ? mostFrequent(acc.teams) : null,
    appearances: acc.appearances,
  }));
}

/**
 * Toute équipe de la feuille qu'aucun tag connu ne désigne, même écrite dans un seul match,
 * avec ses joueurs. Une variante de casse d'une équipe connue ou déjà listée n'est pas
 * redemandée, sauf si c'est l'équipe d'un joueur : son rattachement en dépend.
 */
function detectUnknownTeams(
  sheet: StatsSheet,
  names: readonly ImportName[],
  knownTeamTags: readonly string[],
): ImportAnalysis['unknownTeams'] {
  const nicknameByKey = new Map(names.map((n) => [normalizeAlias(n.nickname), n.nickname]));
  const teamsOfPlayers = new Set(names.flatMap((n) => n.teamTag ?? []));
  /** Le tag qui répond déjà pour chaque équipe, quelle que soit sa casse. */
  const tagByKey = new Map([...teamsOfPlayers, ...knownTeamTags].map((tag) => [teamKey(tag), tag]));

  const nicknamesByTeam = new Map<string, Set<string>>();
  for (const side of sheet.matches.flatMap((m) => m.lines.flatMap((line) => line.sides))) {
    // Sans nom d'équipe, il n'y a rien à créer ni à relier : l'enregistrement refusera le match.
    if (teamKey(side.team) === '') continue;
    const tag = teamsOfPlayers.has(side.team)
      ? side.team
      : (tagByKey.get(teamKey(side.team)) ?? side.team);
    tagByKey.set(teamKey(tag), tagByKey.get(teamKey(tag)) ?? tag);
    if (knownTeamTags.includes(tag)) continue;
    const { nickname, key } = nameOf(side, knownTeamTags);
    const nicknames = nicknamesByTeam.get(tag) ?? new Set<string>();
    nicknamesByTeam.set(tag, nicknames.add(nicknameByKey.get(key) ?? nickname));
  }
  return [...nicknamesByTeam].map(([teamTag, nicknames]) => ({
    teamTag,
    nicknames: [...nicknames].sort(compareNames),
  }));
}

function detectTransfers(names: readonly ImportName[], players: readonly ImportPlayer[]) {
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
