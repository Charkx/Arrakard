import { countBy, mostFrequent } from '../counting.ts';
import { compareNames, normalizeAlias, splitTeamTag } from '../identity/names.ts';
import type { DirectoryPlayer } from '../identity/resolve.ts';
import type { TeamFact } from '../facts.ts';
import { teamKey } from '../match/entry.ts';
import { teamKnownAs } from '../team/rename.ts';
import type { StatsSheet } from './stats-sheet.ts';

export type RosterStatus = 'starter' | 'sub' | 'coach';

/** Un joueur connu, avec ce dont l'analyse d'import a besoin. */
export interface ImportPlayer extends DirectoryPlayer {
  /** Son statut dans son équipe actuelle ; null s'il est sans équipe. */
  readonly status: RosterStatus | null;
}

export interface ImportContext {
  readonly players: readonly ImportPlayer[];
  /** Toutes les équipes de l'organisation, archivées comprises. */
  readonly teams: readonly TeamFact[];
  /**
   * true pour une ligue ou un tournoi : les équipes de la feuille sont des
   * rosters. false pour un In House : ce sont des équipes éphémères.
   */
  readonly teamsAreRosters: boolean;
}

/** Une équipe porte-t-elle exactement ce tag ? */
export const isTeamTag = ({ teams }: Pick<ImportContext, 'teams'>, tag: string): boolean =>
  teams.some((team) => team.tag === tag);

/** Un pseudo distinct de la feuille, et ses matchs. */
export interface SheetName {
  readonly nickname: string;
  readonly appearances: number;
  /** Ses matchs pour chaque équipe, par tag ; vide en In House. */
  readonly gamesByTeam: ReadonlyMap<string, number>;
}

/** Ce que la feuille contient, avant toute décision de l'admin. */
export interface ImportAnalysis {
  readonly names: readonly SheetName[];
  /** Le tag actuel que désigne chaque nom d'équipe de la feuille ; vide en In House. */
  readonly teamTags: ReadonlyMap<string, string>;
  readonly unknownTeams: readonly {
    readonly teamTag: string;
    readonly nicknames: readonly string[];
  }[];
}

/**
 * Ce que contient la feuille : chaque pseudo et ses équipes, et les équipes inconnues. Rien
 * n'est décidé ici : l'admin tranche ensuite, et `importNames` dit à qui correspond chaque
 * pseudo selon ses décisions.
 */
export function analyzeImport(sheet: StatsSheet, context: ImportContext): ImportAnalysis {
  const teamTags = context.teamsAreRosters
    ? collectTeamTags(sheet, context.teams)
    : new Map<string, string>();
  const names = collectNames(sheet, teamTags, context);
  return {
    names,
    teamTags,
    unknownTeams: context.teamsAreRosters
      ? detectUnknownTeams(sheet, names, teamTags, context)
      : [],
  };
}

/**
 * Pseudo d'une performance de la feuille, et sa clé (graphie normalisée) qui
 * identifie un nom dans l'analyse et dans les décisions de l'admin. Le préfixe retiré est une
 * équipe connue, par son tag actuel ou ancien, ou écrite dans la feuille ; ou celle de la ligne dans une autre casse, sauf si
 * le pseudo entier est celui d'un joueur connu.
 */
export function nameOf(
  side: { readonly rawName: string; readonly team: string },
  teamTags: ImportAnalysis['teamTags'],
  { teams, players }: ImportContext,
): { nickname: string; key: string } {
  const [prefix = ''] = side.rawName.trim().split(/\s/);
  const isKnownPlayer = () => {
    const alias = normalizeAlias(side.rawName);
    return players.some((p) => p.aliases.some((a) => normalizeAlias(a) === alias));
  };
  const isTeam =
    prefix === side.team ||
    teams.some(({ tag, formerTags }) => tag === prefix || formerTags.includes(prefix)) ||
    teamTags.has(prefix) ||
    (teamKey(prefix) === teamKey(side.team) && !isKnownPlayer());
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
): SheetName[] {
  const byAlias = new Map<string, NameAccumulator>();

  for (const match of sheet.matches) {
    for (const line of match.lines) {
      for (const side of line.sides) {
        const { nickname, key: alias } = nameOf(side, teamTags, context);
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
    gamesByTeam: context.teamsAreRosters ? acc.teams : new Map<string, number>(),
    appearances: acc.appearances,
  }));
}

/**
 * Le tag que désigne chaque nom d'équipe écrit dans la feuille, vainqueurs compris : celui de
 * l'équipe connue sous ce tag ou ce nom, actuel ou ancien (ADR 0068), sinon la graphie la plus
 * fréquente. La casse ne distingue pas deux équipes.
 */
function collectTeamTags(
  sheet: StatsSheet,
  teams: ImportContext['teams'],
): ReadonlyMap<string, string> {
  const written = countBy([
    ...sheet.matches.flatMap((m) => m.lines.flatMap((line) => line.sides.map((s) => s.team))),
    ...sheet.matches.map((m) => m.winnerTeam),
  ]);
  const tagOf = (team: string): string => {
    if (isTeamTag({ teams }, team)) return team;
    const isSameTeam = (other: string) => teamKey(other) === teamKey(team);
    return (
      teamKnownAs(teams, team)?.team.tag ??
      mostFrequent(new Map([...written].filter(([other]) => isSameTeam(other))))
    );
  };
  return new Map([...written.keys()].map((team) => [team, tagOf(team)]));
}

/** Le tag que désigne un nom d'équipe de la feuille ; le nom lui-même en In House. */
export const teamTagOf = (teamTags: ImportAnalysis['teamTags'], team: string): string =>
  teamTags.get(team) ?? team;

/** Toute équipe de la feuille qui n'est pas connue, même écrite dans un seul match, avec ses joueurs. */
function detectUnknownTeams(
  sheet: StatsSheet,
  names: readonly SheetName[],
  teamTags: ReadonlyMap<string, string>,
  context: ImportContext,
): ImportAnalysis['unknownTeams'] {
  const nicknameByKey = new Map(names.map((n) => [normalizeAlias(n.nickname), n.nickname]));
  const nicknamesByTeam = new Map<string, Set<string>>();
  for (const side of sheet.matches.flatMap((m) => m.lines.flatMap((line) => line.sides))) {
    const tag = teamTagOf(teamTags, side.team);
    // Sans nom d'équipe, il n'y a rien à créer ni à relier : l'enregistrement refusera le match.
    if (teamKey(tag) === '' || isTeamTag(context, tag)) continue;
    const { nickname, key } = nameOf(side, teamTags, context);
    const nicknames = nicknamesByTeam.get(tag) ?? new Set<string>();
    nicknamesByTeam.set(tag, nicknames.add(nicknameByKey.get(key) ?? nickname));
  }
  return [...nicknamesByTeam].map(([teamTag, nicknames]) => ({
    teamTag,
    nicknames: [...nicknames].sort(compareNames),
  }));
}
