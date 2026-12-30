import { describe, expect, it } from 'vitest';
import {
  archiveTeamRequest,
  changeTeamColorRequest,
  changeTeamDivisionsRequest,
  changeTeamLogoRequest,
  createTeamRequest,
  renameTeamRequest,
  restoreTeamRequest,
  transferPlayerRequest,
} from '#contracts/team.ts';
import { MAX_LOGO_BYTES } from '#domain/index.ts';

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

  it('accepte un tag et un nom, mis en forme comme à la création', () => {
    expect(rename({ tag: ' nov ', name: ' Nova ' }).data).toMatchObject({
      tag: 'NOV',
      name: 'Nova',
    });
  });

  it.each([
    ['un tag sans nom', { tag: 'NOV' }],
    ['un nom sans tag', { name: 'Nova' }],
    ['un tag mal formé', { tag: 'N', name: 'Nova' }],
    ['un nom vide', { tag: 'NOV', name: '  ' }],
    ['un nom trop long', { tag: 'NOV', name: 'a'.repeat(81) }],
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

describe('changeTeamLogoRequest', () => {
  const parse = (image: unknown) =>
    changeTeamLogoRequest.safeParse({ organizationId: ORGANIZATION, teamId: ID, image });

  it('rend les octets de l’image envoyée en base64', () => {
    expect(parse('iVBORw==').data?.image).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
  });

  it('laisse passer une image à peine trop lourde : la commande dira pourquoi elle la refuse', () => {
    const image = Buffer.alloc(MAX_LOGO_BYTES + 1).toString('base64');

    expect(parse(image).data?.image).toHaveLength(MAX_LOGO_BYTES + 1);
  });

  it('accepte de retirer le logo', () => {
    expect(parse(null).data?.image).toBeNull();
  });

  it.each([
    ['un texte qui n’est pas du base64', 'pas une image !'],
    ['une adresse', 'https://exemple.test/logo.png'],
    ['aucune image', undefined],
    ['une image démesurée, avant de la décoder', 'A'.repeat(700_004)],
  ])('refuse %s', (_case, image) => {
    expect(parse(image).success).toBe(false);
  });
});
