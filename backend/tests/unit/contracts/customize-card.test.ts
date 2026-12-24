import { describe, expect, it } from 'vitest';
import { customizeCardRequest } from '#contracts/customize-card.ts';
import { CARD_BACKGROUNDS, CARD_TITLES } from '#domain/index.ts';

const ORGANIZATION = { organizationId: '00000000-0000-4000-8000-000000000001' };
const { title, background } = customizeCardRequest.shape;

describe('customizeCardRequest', () => {
  it('connaît exactement les titres et les fonds du domaine', () => {
    expect(title.unwrap().unwrap().options).toEqual(CARD_TITLES.map((t) => t.id));
    expect(background.unwrap().unwrap().options).toEqual(CARD_BACKGROUNDS);
  });

  it.each([
    ['un titre seul', { title: 'rookie' }],
    ['un titre retiré', { title: null }],
    ['un fond seul', { background: 'void' }],
    ['des comptes Riot', { riotAccounts: [{ riotId: 'Zéphyr#EUW', main: true }] }],
  ])('accepte %s, sans rien ajouter', (_case, change) => {
    const body = { ...ORGANIZATION, ...change };
    expect(customizeCardRequest.parse(body)).toEqual(body);
  });

  it.each([
    ['aucun choix', {}],
    ['un titre de prestige, réservé aux badges', { title: 'overlord' }],
    ['un titre libre', { title: 'Le meilleur' }],
    ['un fond inconnu', { background: 'default' }],
    // Le serveur sait qui envoie : personne ne désigne la carte d'un autre.
    ['le joueur visé', { title: 'rookie', playerId: ORGANIZATION.organizationId }],
    ['des badges', { title: 'rookie', selectedBadges: [] }],
    ['un compte sans « principal »', { riotAccounts: [{ riotId: 'Zéphyr#EUW' }] }],
    ['un compte sans fin', { riotAccounts: [{ riotId: 'a'.repeat(200), main: true }] }],
  ])('refuse %s', (_case, change) => {
    expect(customizeCardRequest.safeParse({ ...ORGANIZATION, ...change }).success).toBe(false);
  });
});
