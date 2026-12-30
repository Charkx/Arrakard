import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyAuthSource } from '#src/data/auth-source.ts';
import { supabaseSession } from '#src/data/supabase-auth.ts';

// Ce que le site comprend de l'adresse de retour de Discord, sans joindre
// l'API. Le reste de la connexion se vérifie sur la base locale (`pnpm test:db`).
const CONFIG = { api: 'http://api.invalid', key: 'cle', organizationSlug: 'arrakis' };

/** Une session ouverte plus tôt, que l'API reconnaît, alors qu'elle refuse le nouveau code. */
function givenOldSession() {
  localStorage.setItem(
    'arrakis_auth',
    JSON.stringify({
      access_token: 'jeton',
      refresh_token: 'renouvellement',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: 'u-1', user_metadata: { name: 'Lanterne' } },
    }),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      if (pathname.endsWith('/token')) {
        return Promise.resolve(Response.json({ msg: 'code refusé' }, { status: 400 }));
      }
      if (pathname.endsWith('/organization_members')) {
        return Promise.resolve(Response.json([{ role: 'member' }]));
      }
      if (pathname.endsWith('/editions')) return Promise.resolve(Response.json([]));
      return Promise.resolve(Response.json({ id: 'o-1' }));
    }),
  );
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('réseau coupé'))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
  localStorage.clear();
});

describe('une adresse d’édition mal formée, dans l’espace admin', () => {
  it('est une édition introuvable, sans demander cet identifiant à la base', async () => {
    givenOldSession();
    const { admin } = supabaseSession(CONFIG);

    const form = await admin.editionForm('pas-un-identifiant');

    expect(form.edition).toBeNull();
    expect(await admin.editionMatches('pas-un-identifiant')).toEqual([]);
    const asked = vi
      .mocked(fetch)
      .mock.calls.map(([input]) => (input instanceof Request ? input.url : input.toString()));
    expect(asked.filter((url) => url.includes('pas-un-identifiant'))).toEqual([]);
  });
});

describe('l’heure de début, dans le formulaire d’une édition', () => {
  const EDITION_ID = '20000000-0000-4000-8000-000000000001';

  /** L'API reconnaît la session ; `editions` rend cette ligne, les autres tables sont vides. */
  function givenEdition(row: Readonly<Record<string, unknown>>) {
    givenOldSession();
    const others = globalThis.fetch;
    vi.stubGlobal('fetch', (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      if (pathname.endsWith('/editions')) return Promise.resolve(Response.json([row]));
      return /\/(seasons|players|edition_participants)$/.test(pathname)
        ? Promise.resolve(Response.json([]))
        : others(input, init);
    });
    return supabaseSession(CONFIG).admin;
  }

  it.each([
    ['saisie', '20:30:00', '20:30'],
    ['vide', null, null],
  ])('est lue quand elle est %s', async (_case, start_time, startTime) => {
    const form = await givenEdition({ name: 'IH', start_time }).editionForm(EDITION_ID);

    expect(form.knowsStartTime).toBe(true);
    expect(form.edition).toMatchObject({ name: 'IH', startTime });
  });

  it('manque tant que la base en ligne n’a pas la colonne, sans bloquer le formulaire', async () => {
    const form = await givenEdition({ name: 'IH' }).editionForm(EDITION_ID);

    expect(form.knowsStartTime).toBe(false);
    expect(form.edition?.name).toBe('IH');
    expect(Object.keys(form.edition ?? {})).not.toContain('startTime');
  });

  it.each([
    ['la connaît', { start_time: null }, true],
    ['ne la connaît pas', {}, false],
  ])('à la création, on sait si la base %s', async (_case, row, known) => {
    const form = await givenEdition(row).editionForm(null);

    expect(form).toMatchObject({ edition: null, knowsStartTime: known });
  });
});

describe('les séries, dans l’espace admin', () => {
  const EDITION_ID = '20000000-0000-4000-8000-000000000001';
  const SERIES_ID = '30000000-0000-4000-8000-000000000001';

  /** L'API reconnaît la session, et répond ceci à l'adresse qui finit par `path`. */
  function givenAnswer(path: string, answer: () => Response) {
    givenOldSession();
    const others = globalThis.fetch;
    const answered = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      if (pathname.endsWith(path)) return Promise.resolve(answer());
      return /\/(seasons|players|series)$/.test(pathname)
        ? Promise.resolve(Response.json([]))
        : others(input, init);
    });
    vi.stubGlobal('fetch', answered);
    return { admin: supabaseSession(CONFIG).admin, answered };
  }

  it('sont connues si la base a leur table', async () => {
    const { admin } = givenAnswer('/series', () => Response.json([]));

    expect((await admin.editionForm(null)).knowsSeries).toBe(true);
  });

  it('sont inconnues d’une base sans leur table, sans bloquer le formulaire', async () => {
    const { admin } = givenAnswer('/series', () =>
      Response.json({ code: 'PGRST205', message: 'table inconnue' }, { status: 404 }),
    );

    expect((await admin.editionForm(null)).knowsSeries).toBe(false);
  });

  it('n’empêchent pas de dire une vraie panne', async () => {
    const { admin } = givenAnswer('/series', () =>
      Response.json({ code: '42501', message: 'refusé' }, { status: 403 }),
    );

    await expect(admin.editionForm(null)).rejects.toMatchObject({ code: '42501' });
  });

  const ROW = {
    match_id: 'm-1',
    match_number: 1,
    draft: true,
    is_final: false,
    duration_seconds: 1800,
    winner_team: 'PHA',
    performances: [],
  };
  it.each([
    [
      'avec sa série',
      { matchday: 4, series_id: SERIES_ID, round: null, best_of: 3 },
      { matchday: 4, series: { id: SERIES_ID, round: null, matchday: 4, bestOf: 3 } },
    ],
    ['sans série', { matchday: 4, series_id: null, round: null, best_of: null }, { matchday: 4 }],
    ['d’une base sans séries', {}, { matchday: null }],
  ])('se lisent avec chaque match : %s', async (_case, columns, expected) => {
    const { admin } = givenAnswer('/admin_edition_matches', () =>
      Response.json([{ ...ROW, ...columns }]),
    );

    const [match] = await admin.editionMatches(EDITION_ID);

    expect(match).toMatchObject(expected);
    expect(match?.series === undefined).toBe(!('series' in expected));
  });

  it('se corrigent par la commande du serveur', async () => {
    const { admin, answered } = givenAnswer('/correct-series', () => Response.json({}));

    await admin.correctSeries(EDITION_ID, 3, SERIES_ID, { round: null, matchday: 5, bestOf: 3 });

    const init = answered.mock.calls.at(-1)?.[1];
    expect(JSON.parse(init?.body as string)).toMatchObject({
      editionId: EDITION_ID,
      version: 3,
      seriesId: SERIES_ID,
      round: null,
      matchday: 5,
      bestOf: 3,
    });
  });
});

describe('le retour de Discord', () => {
  it.each(['?', '#'])(
    'est un échec quand l’adresse porte un refus après « %s »',
    async (separator) => {
      window.history.replaceState(null, '', `/login${separator}error=access_denied`);

      const { auth } = supabaseSession(CONFIG);

      await expect(auth.currentUser()).rejects.toThrow('access_denied');
    },
  );

  it('est un échec quand son code n’ouvre aucune session', async () => {
    window.history.replaceState(null, '', '/login?code=perime');

    const { auth } = supabaseSession(CONFIG);

    await expect(auth.currentUser()).rejects.toThrow('aucune session');
  });

  it('dit l’échec une seule fois, puis l’état réel', async () => {
    window.history.replaceState(null, '', '/login?error=access_denied');
    const { auth } = supabaseSession(CONFIG);
    await expect(auth.currentUser()).rejects.toThrow('access_denied');

    const user = await auth.currentUser();

    expect(user).toBeNull();
  });

  it('dit le même échec aux deux affichages que React lance en développement', async () => {
    window.history.replaceState(null, '', '/login?error=access_denied');
    const auth = lazyAuthSource(() => Promise.resolve(supabaseSession(CONFIG).auth));

    const outcomes = await Promise.allSettled([auth.currentUser(), auth.currentUser()]);

    expect(outcomes.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
  });

  it('est un échec quand son code est refusé, même si une ancienne session reste ouverte', async () => {
    givenOldSession();
    localStorage.setItem('arrakis_auth-code-verifier', JSON.stringify('verificateur'));
    window.history.replaceState(null, '', '/login?code=perime');
    const { auth } = supabaseSession(CONFIG);

    await expect(auth.currentUser()).rejects.toThrow('code refusé');

    expect(await auth.currentUser()).toEqual({
      accountId: 'u-1',
      name: 'Lanterne',
      role: 'member',
      adminExpired: false,
    });
  });

  it('ne trouve personne de connecté à une adresse ordinaire', async () => {
    window.history.replaceState(null, '', '/login');

    const { auth } = supabaseSession(CONFIG);

    expect(await auth.currentUser()).toBeNull();
  });
});

describe('ma carte', () => {
  /** L'API reconnaît la session, et répond ceci à la lecture de la carte. */
  function givenCardResponse(card: () => Response) {
    givenOldSession();
    const others = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const { pathname } = new URL(input instanceof Request ? input.url : input);
        return pathname.endsWith('/rpc/my_card') ? Promise.resolve(card()) : others(input, init);
      }),
    );
  }

  it('est lue avec sa note et son palier de la saison active', async () => {
    givenCardResponse(() =>
      Response.json([{ player_id: 'p-1', nickname: 'Lanterne', rating: 83, tier: 'gold' }]),
    );

    const card = await supabaseSession(CONFIG).auth.myCard();

    expect(card).toEqual({
      playerId: 'p-1',
      nickname: 'Lanterne',
      seasonRating: { rating: 83, tier: 'gold' },
    });
  });

  it('n’a pas de note sans partie dans la saison active', async () => {
    givenCardResponse(() =>
      Response.json([{ player_id: 'p-1', nickname: 'Lanterne', rating: null, tier: null }]),
    );

    const card = await supabaseSession(CONFIG).auth.myCard();

    expect(card).toEqual({ playerId: 'p-1', nickname: 'Lanterne', seasonRating: null });
  });

  it('n’existe pas pour un compte qu’aucun admin n’a lié', async () => {
    givenCardResponse(() => Response.json([]));

    expect(await supabaseSession(CONFIG).auth.myCard()).toBeNull();
  });

  it('est un échec, et non une absence de carte, quand la base n’a pas encore la fonction', async () => {
    givenCardResponse(() =>
      Response.json({ code: 'PGRST202', message: 'fonction absente' }, { status: 404 }),
    );

    await expect(supabaseSession(CONFIG).auth.myCard()).rejects.toMatchObject({
      code: 'PGRST202',
    });
  });
});

/** Ce que reçoivent la base et les fonctions : l'adresse, et le corps envoyé. */
function record(answers: Readonly<Record<string, () => Response>>) {
  const sent: { path: string; body: unknown }[] = [];
  givenOldSession();
  const others = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      const name = pathname.split('/').at(-1) ?? '';
      const answer = answers[name];
      if (answer === undefined) return others(input, init);
      sent.push({ path: pathname, body: JSON.parse((init?.body ?? 'null') as string) });
      return Promise.resolve(answer());
    }),
  );
  return sent;
}

describe('l’inscription du compte connecté', () => {
  it('sans session enregistrée, se refuse comme une connexion expirée', async () => {
    const { auth } = supabaseSession(CONFIG);

    await expect(auth.myRegistration('e-1')).rejects.toMatchObject({ reason: 'unauthenticated' });
    await expect(auth.register('e-1', 'TOP')).rejects.toMatchObject({ reason: 'unauthenticated' });
  });

  it('se lit par sa fonction, qui ne reçoit que l’édition', async () => {
    const sent = record({ my_registration: () => Response.json([{ role: 'JGL' }]) });

    expect(await supabaseSession(CONFIG).auth.myRegistration('e-1')).toBe('JGL');
    expect(sent).toEqual([{ path: '/rest/v1/rpc/my_registration', body: { edition: 'e-1' } }]);
  });

  it('n’existe pas si la fonction ne rend rien, et échoue si elle manque', async () => {
    record({ my_registration: () => Response.json([]) });
    expect(await supabaseSession(CONFIG).auth.myRegistration('e-1')).toBeNull();

    record({
      my_registration: () => Response.json({ code: 'PGRST202', message: 'x' }, { status: 404 }),
    });
    await expect(supabaseSession(CONFIG).auth.myRegistration('e-1')).rejects.toMatchObject({
      code: 'PGRST202',
    });
  });

  it('s’écrit et se retire par les commandes du serveur', async () => {
    const sent = record({
      register: () => Response.json({ editionId: 'e-1', role: 'TOP' }),
      unregister: () => Response.json({ editionId: 'e-1' }),
    });
    const { auth } = supabaseSession(CONFIG);

    await auth.register('e-1', 'TOP');
    await auth.unregister('e-1');

    expect(sent.map(({ path, body }) => [path, body])).toMatchObject([
      ['/functions/v1/register', { editionId: 'e-1', role: 'TOP' }],
      ['/functions/v1/unregister', { editionId: 'e-1' }],
    ]);
  });

  it('un refus garde la raison du serveur', async () => {
    record({
      register: () => Response.json({ error: 'edition_full', message: 'Pleine' }, { status: 409 }),
    });

    await expect(supabaseSession(CONFIG).auth.register('e-1', 'TOP')).rejects.toMatchObject({
      reason: 'edition_full',
    });
  });
});

describe('la personnalisation de sa carte (ADR 0055)', () => {
  it('se lit par sa fonction, comptes privés compris', async () => {
    const riotAccounts = [{ riotId: 'Zéphyr#EUW', main: true }];
    const sent = record({
      my_customization: () =>
        Response.json([
          { player_id: 'p-1', title: 'ace', background: 'default', riot_accounts: riotAccounts },
        ]),
    });

    // « default » est le « pas de choix » de la v1.
    expect(await supabaseSession(CONFIG).auth.myCustomization()).toEqual({
      look: { title: 'ace', background: null },
      riotAccounts,
    });
    expect(sent).toMatchObject([{ path: '/rest/v1/rpc/my_customization' }]);
  });

  it('ne se lit pas sans carte liée', async () => {
    record({ my_customization: () => Response.json([]) });

    await expect(supabaseSession(CONFIG).auth.myCustomization()).rejects.toThrow('Aucune carte');
  });

  it('ne se lit pas si la fonction échoue', async () => {
    record({
      my_customization: () => Response.json({ code: 'PGRST202', message: 'x' }, { status: 404 }),
    });

    await expect(supabaseSession(CONFIG).auth.myCustomization()).rejects.toMatchObject({
      code: 'PGRST202',
    });
  });

  it('s’écrit par la commande du serveur, avec les seuls changements', async () => {
    const sent = record({ 'customize-card': () => Response.json({ playerId: 'p-1' }) });

    await supabaseSession(CONFIG).auth.customizeCard({ title: null });

    expect(sent).toMatchObject([{ path: '/functions/v1/customize-card', body: { title: null } }]);
  });

  it('un refus du serveur garde sa raison', async () => {
    record({
      'customize-card': () =>
        Response.json({ error: 'option_locked', message: 'Non' }, { status: 409 }),
    });

    await expect(
      supabaseSession(CONFIG).auth.customizeCard({ title: 'ace' }),
    ).rejects.toMatchObject({ reason: 'option_locked' });
  });
});

describe('les inscrits lus par un admin', () => {
  it('se lisent par leur fonction, avec l’identifiant qui sert à les retirer', async () => {
    const sent = record({
      admin_registrations: () =>
        Response.json([
          {
            registration_id: 'r-1',
            role: 'TOP',
            player_id: 'p-1',
            nickname: 'Zéphyr',
            rating: 83,
            tier: 'gold',
          },
        ]),
    });

    expect(await supabaseSession(CONFIG).admin.registrations('e-1')).toEqual([
      {
        registrationId: 'r-1',
        role: 'TOP',
        playerId: 'p-1',
        nickname: 'Zéphyr',
        rating: 83,
        tier: 'gold',
      },
    ]);
    expect(sent).toMatchObject([
      { path: '/rest/v1/rpc/admin_registrations', body: { edition: 'e-1' } },
    ]);
  });

  it('sont null quand la base en ligne n’a pas encore la fonction ; un autre échec reste un échec', async () => {
    record({
      admin_registrations: () =>
        Response.json({ code: 'PGRST202', message: 'absente' }, { status: 404 }),
    });
    expect(await supabaseSession(CONFIG).admin.registrations('e-1')).toBeNull();

    record({
      admin_registrations: () =>
        Response.json({ code: '42501', message: 'Réservé' }, { status: 403 }),
    });
    await expect(supabaseSession(CONFIG).admin.registrations('e-1')).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('se retirent par la commande du serveur', async () => {
    const sent = record({ 'remove-registration': () => Response.json({ editionId: 'e-1' }) });

    await supabaseSession(CONFIG).admin.removeRegistration('e-1', 'r-1');

    expect(sent).toMatchObject([
      {
        path: '/functions/v1/remove-registration',
        body: { editionId: 'e-1', registrationId: 'r-1' },
      },
    ]);
  });
});

describe('la formule en vigueur, lue par un admin (ADR 0060)', () => {
  /** L'API connaît la formule d'origine, et répond ceci aux notes de patch. */
  function givenPatchNotes(patchNotes: () => Response): readonly URL[] {
    const asked: URL[] = [];
    givenOldSession();
    const others = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : input);
        asked.push(url);
        if (url.pathname.endsWith('/organizations')) {
          return Promise.resolve(Response.json({ id: 'o-1', rating_rules: 'v1' }));
        }
        if (url.pathname.endsWith('/patch_notes_view')) return Promise.resolve(patchNotes());
        return others(input, init);
      }),
    );
    return asked;
  }

  it('est celle de la dernière note de patch de l’organisation', async () => {
    const asked = givenPatchNotes(() => Response.json([{ rules: 'e1_e2', formula_number: 3 }]));

    expect(await supabaseSession(CONFIG).admin.latestRules()).toEqual({
      rules: 'e1_e2',
      formulaNumber: 3,
    });
    const query = asked.find((url) => url.pathname.endsWith('/patch_notes_view'))?.searchParams;
    expect(query?.get('organization_id')).toBe('eq.o-1');
    expect(query?.get('order')).toBe('formula_number.desc');
    expect(query?.get('limit')).toBe('1');
  });

  it('est la formule d’origine sans note de patch', async () => {
    givenPatchNotes(() => Response.json([]));

    expect(await supabaseSession(CONFIG).admin.latestRules()).toEqual({
      rules: 'v1',
      formulaNumber: 0,
    });
  });

  it('est la formule d’origine quand la base en ligne n’a pas encore la vue', async () => {
    givenPatchNotes(() => Response.json({ code: 'PGRST205', message: 'absente' }, { status: 404 }));
    expect(await supabaseSession(CONFIG).admin.latestRules()).toEqual({
      rules: 'v1',
      formulaNumber: 0,
    });
  });

  it('n’est pas devinée quand la lecture échoue pour une autre raison', async () => {
    givenPatchNotes(() => Response.json({ code: '42501', message: 'Réservé' }, { status: 403 }));
    await expect(supabaseSession(CONFIG).admin.latestRules()).rejects.toMatchObject({
      code: '42501',
    });
  });
});

describe('l’aperçu d’une publication', () => {
  it('refusé pendant que la page cherche encore l’organisation, ne dit que ce refus', async () => {
    let asked = 0;
    record({
      'preview-publication': () =>
        Response.json({ error: 'forbidden', message: 'Réservé aux admins.' }, { status: 403 }),
    });
    const others = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input);
      // La première lecture de l'organisation est celle de l'annuaire : elle répond après le refus.
      if (pathname.endsWith('/organizations') && ++asked === 1) {
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
      return others(input, init);
    });

    // Un refus que personne n'attend encore ferait échouer Vitest.
    await expect(supabaseSession(CONFIG).admin.publicationPreview('e-1')).rejects.toMatchObject({
      reason: 'forbidden',
    });
  });
});

describe('simuler une formule, puis publier sa note de patch', () => {
  const PROFILES = [
    { player_id: 'p-1', nickname: 'Hauban', archived: false, team_tag: 'PHA' },
    { player_id: 'p-2', nickname: 'Épave', archived: true, team_tag: null },
  ];
  const aRatingShift = (playerId: string) => ({
    playerId,
    dominantRole: 'TOP',
    ratingBefore: 82,
    ratingAfter: 78,
    tierBefore: 'gold',
    tierAfter: 'silver',
  });
  const SIMULATION = {
    rules: 'e1_e2',
    previousRules: 'v1',
    seasonId: 's-3',
    players: [aRatingShift('p-1'), aRatingShift('p-2')],
  };

  it('demande la simulation au serveur, et nomme les joueurs que la note de patch montrera', async () => {
    const sent = record({
      'simulate-rules': () => Response.json(SIMULATION),
      player_profile_view: () => Response.json(PROFILES),
    });

    const simulation = await supabaseSession(CONFIG).admin.simulateRules('e1_e2');

    expect(sent.find(({ path }) => path.endsWith('/simulate-rules'))?.body).toEqual({
      organizationId: 'o-1',
      rules: 'e1_e2',
    });
    expect(simulation).toEqual({
      previousRules: 'v1',
      betweenSeasons: false,
      shifts: [
        {
          playerId: 'p-1',
          nickname: 'Hauban',
          teamTag: 'PHA',
          dominantRole: 'TOP',
          ratingBefore: 82,
          ratingAfter: 78,
          tierBefore: 'gold',
          tierAfter: 'silver',
        },
      ],
      unlisted: 1,
    });
  });

  it('reconnaît une simulation entre deux saisons', async () => {
    record({
      'simulate-rules': () => Response.json({ ...SIMULATION, seasonId: null, players: [] }),
      player_profile_view: () => Response.json(PROFILES),
    });

    expect(await supabaseSession(CONFIG).admin.simulateRules('e1_e2')).toMatchObject({
      betweenSeasons: true,
      shifts: [],
    });
  });

  it('échoue sans raison du serveur quand la fonction n’est pas en ligne', async () => {
    record({
      'simulate-rules': () =>
        Response.json({ code: 'NOT_FOUND', message: 'Function not found' }, { status: 404 }),
      player_profile_view: () => Response.json(PROFILES),
    });

    await expect(supabaseSession(CONFIG).admin.simulateRules('e1_e2')).rejects.toMatchObject({
      name: 'CommandFailed',
      reason: undefined,
    });
  });

  it('envoie la formule et le texte de la note de patch', async () => {
    const sent = record({ 'publish-patch-note': () => Response.json({ patchNoteId: 'n-1' }) });
    const text = { title: 'Titre', reason: 'Raison', changeBefore: 'Avant', changeAfter: 'Après' };

    await supabaseSession(CONFIG).admin.publishPatchNote('e1_e2', text);

    expect(sent).toEqual([
      {
        path: '/functions/v1/publish-patch-note',
        body: { organizationId: 'o-1', rules: 'e1_e2', ...text },
      },
    ]);
  });
});

describe('les matchs à venir, lus et envoyés par un admin (ADR 0062)', () => {
  const ENTRY = {
    matchday: 3,
    teamIds: ['t-1', 't-2'] as const,
    date: '2026-12-18',
    time: '21:00',
  };
  const ROW = {
    scheduled_match_id: 'sm-1',
    edition_id: 'e-1',
    matchday: 3,
    starts_at: '2026-12-18T20:00:00+00:00',
    team_a_id: 't-1',
    team_a_tag: 'PHA',
    team_a_name: 'Phares',
    team_b_id: 't-2',
    team_b_tag: 'MAR',
    team_b_name: 'Marées',
    played: true,
  };
  const teams = [{ id: 't-1', name: 'Phares', divisions: ['div1'] }];

  it('se lisent avec les équipes, joués ou non', async () => {
    record({
      scheduled_matches_view: () => Response.json([ROW]),
      teams: () => Response.json(teams),
    });

    expect(await supabaseSession(CONFIG).admin.scheduledMatches('e-1')).toMatchObject({
      matches: [{ scheduledMatchId: 'sm-1', startsAt: '2026-12-18T20:00:00.000Z', played: true }],
      teams,
    });
  });

  it.each([
    ['n’a pas encore', {}, false],
    ['a', { cancelled: false, forfeit_team_id: null }, true],
  ])(
    'se tranchent seulement si la base en ligne %s les colonnes',
    async (_case, columns, canRule) => {
      record({
        scheduled_matches_view: () => Response.json([{ ...ROW, ...columns }]),
        teams: () => Response.json(teams),
      });

      expect((await supabaseSession(CONFIG).admin.scheduledMatches('e-1'))?.canRule).toBe(canRule);
    },
  );

  it('sont null quand la base en ligne n’a pas encore la vue ; un autre échec reste un échec', async () => {
    const failing = (code: string) => () =>
      Response.json({ code, message: 'Non' }, { status: 404 });
    record({ scheduled_matches_view: failing('PGRST205'), teams: () => Response.json(teams) });
    expect(await supabaseSession(CONFIG).admin.scheduledMatches('e-1')).toBeNull();

    record({ scheduled_matches_view: failing('42501'), teams: () => Response.json(teams) });
    await expect(supabaseSession(CONFIG).admin.scheduledMatches('e-1')).rejects.toMatchObject({
      code: '42501',
    });
  });

  it('se saisissent, se corrigent, se tranchent et se suppriment par les commandes du serveur', async () => {
    const ok = () => Response.json({ editionId: 'e-1' });
    const sent = record({
      'schedule-match': ok,
      'correct-scheduled-match': ok,
      'rule-scheduled-match': ok,
      'delete-scheduled-match': ok,
    });
    const { admin } = supabaseSession(CONFIG);

    await admin.scheduleMatch('e-1', 3, ENTRY);
    await admin.correctScheduledMatch('e-1', 4, 'sm-1', ENTRY);
    await admin.ruleScheduledMatch('e-1', 5, 'sm-1', null);
    await admin.deleteScheduledMatch('e-1', 6, 'sm-1');

    expect(sent).toMatchObject([
      { path: '/functions/v1/schedule-match', body: { editionId: 'e-1', version: 3, ...ENTRY } },
      {
        path: '/functions/v1/correct-scheduled-match',
        body: { editionId: 'e-1', version: 4, scheduledMatchId: 'sm-1', ...ENTRY },
      },
      {
        path: '/functions/v1/rule-scheduled-match',
        body: { editionId: 'e-1', version: 5, scheduledMatchId: 'sm-1', ruling: null },
      },
      {
        path: '/functions/v1/delete-scheduled-match',
        body: { editionId: 'e-1', version: 6, scheduledMatchId: 'sm-1' },
      },
    ]);
  });
});
describe('les équipes, lues et envoyées par un admin', () => {
  it('se lisent avec les équipes archivées à part', async () => {
    const aRow = (id: string, tag: string, archived_at: string | null) => ({
      id,
      tag,
      name: `Équipe ${tag}`,
      divisions: ['div2'],
      color: null,
      archived_at,
    });
    record({
      teams: () =>
        Response.json([aRow('t-1', 'MAR', '2026-12-01T10:00:00Z'), aRow('t-2', 'PHA', null)]),
      players: () => Response.json([]),
      team_memberships: () => Response.json([]),
    });

    const { teams, archivedTeams } = await supabaseSession(CONFIG).admin.rosters();

    expect(teams.map(({ tag }) => tag)).toEqual(['PHA']);
    expect(archivedTeams).toEqual([
      { id: 't-1', tag: 'MAR', name: 'Équipe MAR', divisions: ['div2'], color: null },
    ]);
  });

  it('se renomment par la commande du serveur', async () => {
    const sent = record({ 'rename-team': () => Response.json({ teamId: 't-1' }) });

    await supabaseSession(CONFIG).admin.renameTeam('t-1', 'NOV', 'Nova');

    expect(sent).toMatchObject([
      {
        path: '/functions/v1/rename-team',
        body: { organizationId: 'o-1', teamId: 't-1', tag: 'NOV', name: 'Nova' },
      },
    ]);
  });

  it('se lisent pour l’import avec leurs anciens noms, ou sans si la base ne les a pas encore', async () => {
    const row = { id: 't-1', tag: 'NOV', name: 'Nova', archived_at: null };
    record({
      import_directory: () => Response.json([]),
      teams: () =>
        Response.json([
          { ...row, former_tags: ['NOX'], former_names: ['Noxus'] },
          { ...row, id: 't-2', archived_at: '2026-12-01T10:00:00Z' },
        ]),
    });

    const { teams } = await supabaseSession(CONFIG).admin.importDirectory();

    const team = { id: 't-1', tag: 'NOV', name: 'Nova', archived: false };
    expect(teams).toEqual([
      { ...team, formerTags: ['NOX'], formerNames: ['Noxus'] },
      { ...team, id: 't-2', archived: true, formerTags: [], formerNames: [] },
    ]);
  });

  it('changent de division et se restaurent par les commandes du serveur', async () => {
    const ok = () => Response.json({ teamId: 't-1' });
    const sent = record({ 'change-team-divisions': ok, 'restore-team': ok });
    const { admin } = supabaseSession(CONFIG);

    await admin.changeTeamDivisions('t-1', ['div1']);
    await admin.restoreTeam('t-1');

    expect(sent).toMatchObject([
      {
        path: '/functions/v1/change-team-divisions',
        body: { organizationId: 'o-1', teamId: 't-1', divisions: ['div1'] },
      },
      { path: '/functions/v1/restore-team', body: { organizationId: 'o-1', teamId: 't-1' } },
    ]);
  });
});

describe('renommer un joueur', () => {
  it('envoie le pseudo, et si l’admin accepte un homonyme', async () => {
    const sent = record({ 'rename-player': () => Response.json({}) });
    const { admin } = supabaseSession(CONFIG);

    await admin.renamePlayer('p-1', 'Mistral', true);

    expect(sent).toMatchObject([
      {
        path: '/functions/v1/rename-player',
        body: {
          organizationId: 'o-1',
          playerId: 'p-1',
          nickname: 'Mistral',
          homonymAccepted: true,
        },
      },
    ]);
  });
});

describe('les chaînes suivies', () => {
  it('se lisent dans l’ordre choisi par les admins', async () => {
    record({ followed_channels: () => Response.json([{ login: 'deux' }, { login: 'un' }]) });

    expect(await supabaseSession(CONFIG).admin.followedChannels()).toEqual(['deux', 'un']);
    const asked = vi
      .mocked(fetch)
      .mock.calls.map(([input]) => (input instanceof Request ? input.url : input.toString()));
    expect(asked.find((url) => url.includes('followed_channels'))).toContain('order=position');
  });

  it('sont absentes, et non en panne, quand la base n’a pas encore la table', async () => {
    record({
      followed_channels: () =>
        Response.json({ code: 'PGRST205', message: 'table absente' }, { status: 404 }),
    });

    expect(await supabaseSession(CONFIG).admin.followedChannels()).toBeNull();
  });

  it('sont en panne pour toute autre erreur de la base', async () => {
    record({
      followed_channels: () =>
        Response.json({ code: '57014', message: 'trop long' }, { status: 400 }),
    });

    await expect(supabaseSession(CONFIG).admin.followedChannels()).rejects.toMatchObject({
      code: '57014',
    });
  });

  it('changent par les commandes du serveur', async () => {
    const sent = record({
      'follow-channel': () => Response.json({ login: 'deux' }),
      'reorder-followed-channels': () => Response.json({}),
      'unfollow-channel': () => Response.json({ login: 'un' }),
    });
    const { admin } = supabaseSession(CONFIG);

    await admin.followChannel('Deux');
    await admin.reorderFollowedChannels(['un', 'deux'], ['deux', 'un']);
    await admin.unfollowChannel('un');

    expect(sent).toEqual([
      { path: '/functions/v1/follow-channel', body: { organizationId: 'o-1', channel: 'Deux' } },
      {
        path: '/functions/v1/reorder-followed-channels',
        body: { organizationId: 'o-1', before: ['un', 'deux'], after: ['deux', 'un'] },
      },
      { path: '/functions/v1/unfollow-channel', body: { organizationId: 'o-1', login: 'un' } },
    ]);
  });
});
