import { describe, expect, it } from 'vitest';
import {
  archiveTeamRequest,
  changeTeamColorRequest,
  changeTeamDivisionsRequest,
  createTeamRequest,
  renameTeamRequest,
  restoreTeamRequest,
  transferPlayerRequest,
} from '#contracts/team.ts';

const ORGANIZATION = '00000000-0000-4000-8000-000000000001';
const ID = '00000000-0000-4000-8000-000000000002';

describe('createTeamRequest', () => {
  it('accepte un tag, un nom et des divisions ; met le tag en majuscules', () => {
    expect(
      createTeamRequest.parse({
        organizationId: ORGANIZATION,
        tag: ' ark ',
        name: ' Arrakis ',
        divisions: ['div1'],
      }),
    ).toEqual({ organizationId: ORGANIZATION, tag: 'ARK', name: 'Arrakis', divisions: ['div1'] });
  });

  it.each([
    ['un tag d’une lettre', { tag: 'A', name: 'Arrakis', divisions: [] }],
    ['un tag de cinq lettres', { tag: 'ARRAK', name: 'Arrakis', divisions: [] }],
    ['un tag avec un espace', { tag: 'A K', name: 'Arrakis', divisions: [] }],
    ['un tag avec un chiffre', { tag: 'AR1', name: 'Arrakis', divisions: [] }],
    ['un nom vide', { tag: 'ARK', name: '  ', divisions: [] }],
    ['une division inconnue', { tag: 'ARK', name: 'Arrakis', divisions: ['div3'] }],
    ['une division en double', { tag: 'ARK', name: 'Arrakis', divisions: ['div1', 'div1'] }],
  ])('refuse %s', (_case, body) => {
    expect(createTeamRequest.safeParse({ organizationId: ORGANIZATION, ...body }).success).toBe(
      false,
    );
  });
});

describe('transferPlayerRequest', () => {
  it('accepte une nouvelle place, ou aucune', () => {
    const to = { teamId: ID, status: 'sub' };
    expect(
      transferPlayerRequest.parse({ organizationId: ORGANIZATION, playerId: ID, to }).to,
    ).toEqual(to);
    expect(
      transferPlayerRequest.parse({ organizationId: ORGANIZATION, playerId: ID, to: null }).to,
    ).toBeNull();
  });

  it('refuse un statut de roster inconnu', () => {
    expect(
      transferPlayerRequest.safeParse({
        organizationId: ORGANIZATION,
        playerId: ID,
        to: { teamId: ID, status: 'captain' },
      }).success,
    ).toBe(false);
  });
});

describe('changeTeamColorRequest', () => {
  const withColor = (color: unknown) =>
    changeTeamColorRequest.safeParse({ organizationId: ORGANIZATION, teamId: ID, color });

  it('accepte une couleur #rrggbb, mise en minuscules, ou aucune', () => {
    expect(withColor('#3FB8C9').data?.color).toBe('#3fb8c9');
    expect(withColor(null).data?.color).toBeNull();
  });

  it.each([
    ['une couleur mal écrite', 'bleu'],
    ['une couleur courte', '#3fb'],
    ['une couleur absente', undefined],
  ])('refuse %s', (_case, color) => {
    expect(withColor(color).success).toBe(false);
  });
});

describe('changeTeamDivisionsRequest', () => {
  const withDivisions = (divisions: unknown) =>
    changeTeamDivisionsRequest.safeParse({ organizationId: ORGANIZATION, teamId: ID, divisions });

  it('accepte une division, les deux, ou aucune', () => {
    expect(withDivisions(['div1']).data?.divisions).toEqual(['div1']);
    expect(withDivisions(['div1', 'div2']).data?.divisions).toEqual(['div1', 'div2']);
    expect(withDivisions([]).data?.divisions).toEqual([]);
  });

  it.each([
    ['une division inconnue', ['div3']],
    ['une division en double', ['div1', 'div1']],
    ['des divisions absentes', undefined],
  ])('refuse %s', (_case, divisions) => {
    expect(withDivisions(divisions).success).toBe(false);
  });
});

describe('renameTeamRequest', () => {
  const rename = (request: object) =>
    renameTeamRequest.safeParse({ organizationId: ORGANIZATION, teamId: ID, ...request });

  it('accepte un tag, un nom ou les deux, mis en forme comme à la création', () => {
    expect(rename({ tag: ' nov ' }).data).toMatchObject({ tag: 'NOV' });
    expect(rename({ name: ' Nova ' }).data).toMatchObject({ name: 'Nova' });
    expect(rename({ tag: 'NOV', name: 'Nova' }).success).toBe(true);
  });

  it.each([
    ['rien à changer', {}],
    ['un tag mal formé', { tag: 'N' }],
    ['un nom vide', { name: '  ' }],
    ['un nom trop long', { name: 'a'.repeat(81) }],
  ])('refuse %s', (_case, request) => {
    expect(rename(request).success).toBe(false);
  });
});

describe('restoreTeamRequest', () => {
  it('refuse une équipe qui n’est pas un identifiant', () => {
    const withTeam = (teamId: string) =>
      restoreTeamRequest.safeParse({ organizationId: ORGANIZATION, teamId }).success;

    expect(withTeam(ID)).toBe(true);
    expect(withTeam('ARK')).toBe(false);
  });
});

describe('archiveTeamRequest', () => {
  it('refuse une équipe qui n’est pas un identifiant', () => {
    expect(
      archiveTeamRequest.safeParse({ organizationId: ORGANIZATION, teamId: 'ARK' }).success,
    ).toBe(false);
  });
});
