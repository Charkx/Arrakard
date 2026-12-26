import type { Matchup } from '../edition/final.ts';
import { teamsAreRosters } from '../edition/status.ts';
import type { EditionType, Facts, TeamFact } from '../facts.ts';
import { teamKey } from '../match/entry.ts';
import { permanentTeam } from './permanent.ts';

/** Comment une équipe est connue sous un texte. Dans cet ordre : le premier trouvé compte. */
export type KnownAs = 'tag' | 'formerTag' | 'formerName' | 'name';

export interface KnownTeam {
  readonly team: TeamFact;
  readonly as: KnownAs;
}

/**
 * L'équipe qu'un texte désigne, actuel ou ancien (ADR 0068). Un ancien nom passe avant un nom
 * actuel : entre deux équipes déjà homonymes, il dit laquelle avait les matchs.
 */
export function teamKnownAs(teams: readonly TeamFact[], text: string): KnownTeam | undefined {
  const key = teamKey(text);
  const isText = (other: string) => teamKey(other) === key;
  const find = (as: KnownAs, team: TeamFact | undefined) => team && { team, as };
  return (
    find(
      'tag',
      teams.find(({ tag }) => isText(tag)),
    ) ??
    find(
      'formerTag',
      teams.find(({ formerTags }) => formerTags.some(isText)),
    ) ??
    find(
      'formerName',
      teams.find(({ formerNames }) => formerNames.some(isText)),
    ) ??
    find('name', permanentTeam(teams, text))
  );
}

/**
 * Le texte d'une équipe dans un match, comme si elle s'était toujours appelée ainsi : un ancien
 * tag donne le tag actuel, un ancien nom le nom actuel. Une équipe d'un soir garde son nom.
 * La fonction SQL `current_team_text` suit la même règle.
 */
export function currentTeamText(
  teams: readonly TeamFact[],
  type: EditionType,
  text: string,
): string {
  if (!teamsAreRosters(type)) return text;
  const known = teamKnownAs(teams, text);
  if (known?.as === 'formerTag') return known.team.tag;
  if (known?.as === 'formerName') return known.team.name;
  return text;
}

/**
 * Ces deux textes désignent-ils la même équipe permanente, sous son tag ou son nom, actuel ou
 * ancien ? Jamais entre deux équipes d'un soir, qui se nomment librement.
 */
export function isSameTeam(
  teams: readonly TeamFact[],
  type: EditionType,
  [a, b]: Matchup,
): boolean {
  if (!teamsAreRosters(type)) return false;
  const first = teamKnownAs(teams, a);
  return first !== undefined && first.team.id === teamKnownAs(teams, b)?.team.id;
}

type MatchFacts = Pick<Facts, 'matches' | 'performances'>;

/** Ces matchs, chaque équipe sous son texte actuel (`currentTeamText`). */
export function withCurrentTeams<M extends MatchFacts>(
  facts: M,
  { teams, editions }: Pick<Facts, 'teams' | 'editions'>,
): M {
  if (teams.every((t) => t.formerTags.length === 0 && t.formerNames.length === 0)) return facts;
  const typeOf = new Map(editions.map(({ id, type }) => [id, type]));
  const typeOfMatch = new Map(facts.matches.map((m) => [m.id, typeOf.get(m.editionId)]));
  const current = (type: EditionType | undefined, text: string) =>
    type === undefined ? text : currentTeamText(teams, type, text);
  return {
    ...facts,
    matches: facts.matches.map((m) => ({
      ...m,
      winnerTeam: current(typeOf.get(m.editionId), m.winnerTeam),
    })),
    performances: facts.performances.map((p) => ({
      ...p,
      team: current(typeOfMatch.get(p.matchId), p.team),
    })),
  };
}

/** Le tag et le nom d'une équipe, et ceux qu'elle a portés. */
export type TeamIdentity = Pick<TeamFact, 'tag' | 'name' | 'formerTags' | 'formerNames'>;

export type TeamRenamePlan =
  | { readonly ok: true; readonly identity: TeamIdentity }
  | { readonly ok: false; readonly reason: 'unchanged' }
  | {
      readonly ok: false;
      readonly reason: 'taken';
      readonly text: string;
      readonly by: KnownTeam;
    };

/**
 * Renomme une équipe (ADR 0068) : l'un des deux textes peut rester le même. Elle retient ce qu'elle quitte,
 * pour garder ses matchs. Un texte qui désigne déjà une autre équipe est refusé.
 */
export function planTeamRename(
  team: TeamFact,
  { tag, name }: Pick<TeamIdentity, 'tag' | 'name'>,
  teams: readonly TeamFact[],
): TeamRenamePlan {
  if (tag === team.tag && name === team.name) return { ok: false, reason: 'unchanged' };

  const others = teams.filter(({ id }) => id !== team.id);
  for (const [text, previous] of [
    [tag, team.tag],
    [name, team.name],
  ] as const) {
    if (teamKey(text) === teamKey(previous)) continue;
    const by = teamKnownAs(others, text);
    if (by !== undefined) return { ok: false, reason: 'taken', text, by };
  }

  /** Les anciens textes, avec celui qu'elle quitte s'il la désignait, sans celui qu'elle prend. */
  const former = (known: readonly string[], left: string, taken: string): readonly string[] => {
    const isHers = teamKnownAs(teams, left)?.team.id === team.id;
    const texts = isHers ? [...known.filter((t) => teamKey(t) !== teamKey(left)), left] : known;
    return texts.filter((text) => teamKey(text) !== teamKey(taken));
  };
  return {
    ok: true,
    identity: {
      tag,
      name,
      formerTags: former(team.formerTags, team.tag, tag),
      formerNames: former(team.formerNames, team.name, name),
    },
  };
}
