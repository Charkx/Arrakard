import { describe, expect, it } from 'vitest';
import {
  byDesiredRole,
  registrationFacts,
  type AdminRegistration,
} from '#src/features/admin/registrations.ts';
import { anEditionMatch, league } from '#support/edition-matches.ts';

const aRegistration = (overrides: Partial<AdminRegistration>): AdminRegistration => ({
  registrationId: 'r-1',
  playerId: null,
  nickname: 'Embrun',
  role: 'TOP',
  rating: null,
  tier: null,
  ...overrides,
});

describe('byDesiredRole', () => {
  it('range les inscrits par rôle, dans l’ordre des rôles, « Peu importe » à la fin', () => {
    const roles = (['FILL', 'SUP', 'TOP', 'MID'] as const).map((role) => aRegistration({ role }));

    expect(byDesiredRole(roles).map((group) => group.role)).toEqual(['TOP', 'MID', 'SUP', 'FILL']);
  });

  it('dans un rôle, la meilleure note d’abord, puis ceux qui n’en ont pas', () => {
    const [group] = byDesiredRole([
      aRegistration({ nickname: 'Sans carte' }),
      aRegistration({ nickname: 'Brise', playerId: 'p-1', rating: 71, tier: 'silver' }),
      aRegistration({ nickname: 'Zéphyr', playerId: 'p-2', rating: 83, tier: 'gold' }),
    ]);

    expect(group?.registrations.map((r) => r.nickname)).toEqual(['Zéphyr', 'Brise', 'Sans carte']);
  });
});

describe('registrationFacts', () => {
  const edition = league('s-2').edition;
  if (edition === null) throw new Error('Le jeu d’essai a une édition.');

  it('un brouillon n’est pas un résultat publié', () => {
    const draft = anEditionMatch({ draft: true, isFinal: true });

    expect(registrationFacts(edition, true, [draft])).toMatchObject({
      type: 'league_div2',
      seasonClosed: true,
      hasPublishedResults: false,
      hasPublishedFinal: false,
    });
  });

  it('un match publié en est un, et sa finale aussi', () => {
    expect(registrationFacts(edition, false, [anEditionMatch({ isFinal: true })])).toMatchObject({
      seasonClosed: false,
      hasPublishedResults: true,
      hasPublishedFinal: true,
    });
  });
});
