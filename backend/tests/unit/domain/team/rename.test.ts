import { describe, expect, it } from 'vitest';
import type { EditionType, TeamFact } from '#domain/facts.ts';
import { permanentTeam } from '#domain/team/permanent.ts';
import { currentTeamText, isSameTeam, planTeamRename, teamKnownAs } from '#domain/team/rename.ts';
import { aTeam, RENAMED_TEAMS, TEAM_TEXT_CASES } from '#support/domain/team-texts.ts';

const ARK = aTeam({ id: 'ark', tag: 'ARK', name: 'Arrakeen' });
const SAL = aTeam({ id: 'sal', tag: 'SAL', name: 'Salusa' });

/** Le plan d'un renommage : ce que la demande ne précise pas reste celui de l'équipe. */
const plan = (
  team: TeamFact,
  request: { readonly tag?: string; readonly name?: string },
  teams: readonly TeamFact[],
) => planTeamRename(team, { tag: team.tag, name: team.name, ...request }, teams);

/** Le plan d'un renommage accepté. */
function planned(...args: Parameters<typeof plan>) {
  const result = plan(...args);
  if (!result.ok) throw new Error(result.reason);
  return result.identity;
}

describe('currentTeamText', () => {
  it.each(TEAM_TEXT_CASES)('$why', ({ type = 'league_div1', text, current }) => {
    expect(currentTeamText(RENAMED_TEAMS, type, text)).toBe(current);
  });
});

describe('teamKnownAs', () => {
  it.each([
    ['nov', 'tag'],
    [' Nova', 'name'],
    ['OLD', 'formerTag'],
    // À la fois un ancien tag et un ancien nom : le tag passe d'abord.
    ['Ark ', 'formerTag'],
  ])('dit quelle équipe un texte désigne déjà, et comment : « %s »', (text, as) => {
    expect(teamKnownAs(RENAMED_TEAMS, text)).toEqual({ team: RENAMED_TEAMS[0], as });
  });

  it('ne trouve personne pour un texte libre', () => {
    expect(teamKnownAs(RENAMED_TEAMS, 'Mystère')).toBeUndefined();
  });
});

describe('isSameTeam', () => {
  it.each<[string, EditionType, readonly [string, string], boolean]>([
    ['un ancien tag et le tag actuel', 'league_div1', ['ARK', 'NOV'], true],
    ['un tag et le nom de la même équipe', 'tournament', ['nov', ' Nova '], true],
    ['deux équipes différentes', 'league_div1', ['ARK', 'SAL'], false],
    ['deux textes inconnus', 'league_div1', ['Mystère', 'Énigme'], false],
    ['les mêmes textes, un soir d’In House', 'inhouse', ['ARK', 'NOV'], false],
  ])('%s, en %s', (_case, type, teams, same) => {
    expect(isSameTeam(RENAMED_TEAMS, type, teams)).toBe(same);
  });
});

describe('planTeamRename', () => {
  it('donne le nouveau tag et le nouveau nom, et retient les anciens', () => {
    expect(planned(ARK, { tag: 'NOV', name: 'Nova' }, [ARK, SAL])).toEqual({
      tag: 'NOV',
      name: 'Nova',
      formerTags: ['ARK'],
      formerNames: ['Arrakeen'],
    });
  });

  it('change le nom seul, ou le tag seul', () => {
    expect(planned(ARK, { name: 'Nova' }, [ARK])).toMatchObject({ tag: 'ARK', formerTags: [] });
    expect(planned(ARK, { tag: 'NOV' }, [ARK])).toMatchObject({
      name: 'Arrakeen',
      formerNames: [],
    });
  });

  it('garde les anciens noms des renommages précédents', () => {
    const nova = aTeam({ id: 'ark', tag: 'NOV', name: 'Nova', formerNames: ['Arrakeen'] });

    expect(planned(nova, { name: 'Supernova' }, [nova]).formerNames).toEqual(['Arrakeen', 'Nova']);
  });

  it('laisse l’équipe reprendre l’un de ses anciens noms, qui n’est alors plus ancien', () => {
    const nova = aTeam({
      id: 'ark',
      tag: 'NOV',
      name: 'Nova',
      formerTags: ['ARK'],
      formerNames: ['Arrakeen'],
    });

    expect(planned(nova, { tag: 'ARK', name: 'Arrakeen' }, [nova, SAL])).toEqual({
      tag: 'ARK',
      name: 'Arrakeen',
      formerTags: ['NOV'],
      formerNames: ['Nova'],
    });
  });

  it('une simple correction de casse ne laisse pas d’ancien nom', () => {
    expect(planned(ARK, { name: 'ARRAKEEN' }, [ARK])).toMatchObject({
      name: 'ARRAKEEN',
      formerNames: [],
    });
  });

  it('refuse un renommage qui ne change rien', () => {
    expect(plan(ARK, { tag: 'ARK', name: 'Arrakeen' }, [ARK])).toEqual({
      ok: false,
      reason: 'unchanged',
    });
  });

  it.each([
    ['le tag', { tag: 'SAL' }, 'SAL', 'tag'],
    ['le nom', { name: 'salusa' }, 'salusa', 'name'],
    ['le tag, pris comme nom,', { name: 'Sal' }, 'Sal', 'tag'],
    ['un ancien tag', { tag: 'OLD' }, 'OLD', 'formerTag'],
    ['un ancien nom', { name: 'Corrino' }, 'Corrino', 'formerName'],
  ])('refuse %s d’une autre équipe, même archivée', (_case, request, text, as) => {
    const other = { ...SAL, archived: true, formerTags: ['OLD'], formerNames: ['Corrino'] };

    expect(plan(ARK, request, [ARK, other])).toEqual({
      ok: false,
      reason: 'taken',
      text,
      by: { team: other, as },
    });
  });

  describe('entre deux équipes déjà homonymes', () => {
    const holder = aTeam({ id: 'a', tag: 'AAA', name: 'Arrakeen' });
    const homonym = aTeam({ id: 'b', tag: 'BBB', name: 'Arrakeen' });

    it.each([
      ['celle que le nom désignait garde ses matchs', holder, ['Arrakeen']],
      ['l’autre n’en prend aucun', homonym, []],
    ])('%s', (_case, team, formerNames) => {
      const identity = planned(team, { name: 'Nova' }, [holder, homonym]);
      const after = [holder, homonym].map((t) => (t.id === team.id ? { ...t, ...identity } : t));

      expect(identity.formerNames).toEqual(formerNames);
      const text = currentTeamText(after, 'league_div1', 'Arrakeen');
      expect(permanentTeam(after, text)?.id).toBe('a');
    });

    it('le tag de l’une se change sans toucher au nom partagé', () => {
      expect(planned(homonym, { tag: 'NOV', name: 'Arrakeen' }, [holder, homonym])).toMatchObject({
        tag: 'NOV',
        formerTags: ['BBB'],
      });
    });
  });
});
