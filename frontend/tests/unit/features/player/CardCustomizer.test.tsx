import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Career, StoredLook } from '@arrakis/backend/domain';
import { CommandFailed } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import type {
  CustomizationChange,
  MyCustomization,
  PlayerCustomization,
} from '#src/features/player/customization.ts';
import type { BadgeWinView, PlayerPageData } from '#src/features/player/player.ts';
import { aProfile, goBack, goTo, NOBODY, openSite } from '#support/render.tsx';
import { aBadge, aMatch } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const NO_LOOK: StoredLook = { title: null, background: null };

/** Un joueur Élite de 12 parties : « Recrue » et « Habitué » lui sont ouverts, entre autres. */
const aCareer = (rating: number | null = 92, overrides: Partial<Career> = {}): Career => ({
  games: 12,
  wins: 6,
  kills: 24,
  deaths: 48,
  assists: 24,
  roles: ['JGL'],
  teams: ['PHA'],
  eventMvps: 0,
  seasonRating: rating === null ? null : { rating, impact: 60, consistency: 60, clutch: 60 },
  ...overrides,
});

const aCustomization = (overrides: Partial<PlayerCustomization> = {}): PlayerCustomization => ({
  look: NO_LOOK,
  mainRiotId: null,
  career: aCareer(),
  ...overrides,
});

/** Un membre connecté, à qui la carte de Lanterne est liée. */
const owner = (
  mine: Partial<MyCustomization> = {},
  overrides: Partial<AuthSource> = {},
): AuthSource => ({
  ...NOBODY,
  hasSavedSession: () => true,
  currentUser: () =>
    Promise.resolve({ accountId: 'u-1', name: 'Gardien', role: 'member', adminExpired: false }),
  myCard: () =>
    Promise.resolve({ playerId: 'p-lanterne', nickname: 'Lanterne', seasonRating: null }),
  myCustomization: () => Promise.resolve({ look: NO_LOOK, riotAccounts: [], ...mine }),
  ...overrides,
});

function openPlayer(
  auth: AuthSource,
  customization: PlayerCustomization | undefined = aCustomization(),
  profile = aProfile(),
) {
  openSite('/player/p-lanterne', {
    players: { 'p-lanterne': { profile, matches: [], customization } },
    auth,
  });
}

const opener = () => screen.findByRole('button', { name: 'Personnaliser' });
const dialog = () => screen.findByRole('dialog', { name: 'Personnaliser ma page' });
/** La fenêtre ouverte, ses choix chargés. */
async function openDialog() {
  fireEvent.click(await opener());
  const form = within(await dialog());
  await form.findByRole('button', { name: 'Enregistrer' });
  return form;
}
const save = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
};
const closed = () => screen.queryByRole('dialog') === null;
/** La carte de la page, puis celle de la fenêtre, qui montre les choix en cours. */
const frame = () => document.querySelector('.pp-card .pch-frame');
const preview = () => document.querySelector('.cc-preview .pch-frame');
const cardTitle = (card = frame()) => card?.querySelector('.pch-title')?.textContent;

describe('les boutons de la bannière', () => {
  /** Ce que l'œil lit : le nom du compte, après la virgule, est pour le lecteur d'écran. */
  const names = () =>
    [...(document.querySelector('.pp-buttons')?.children ?? [])].map(
      (button) => button.textContent.split(',')[0],
    );

  it.each([
    ['avec une carte', aProfile()],
    ['sans carte', aProfile({ season: null })],
  ])('sont tous là %s, « Personnaliser » d’abord', async (_case, profile) => {
    openPlayer(owner(), aCustomization({ mainRiotId: 'Lanterne#EUW' }), profile);

    await opener();

    expect(names()).toEqual(['Personnaliser', 'Partager', 'OP.GG', 'DPM']);
    expect(document.querySelector('.pp-banner .pp-buttons')).not.toBeNull();
  });

  it('montrent à un visiteur « Partager », puis les liens du compte Riot', async () => {
    openPlayer(NOBODY, aCustomization({ mainRiotId: 'Lanterne#EUW' }));

    await screen.findByRole('button', { name: 'Partager' });

    expect(names()).toEqual(['Partager', 'OP.GG', 'DPM']);
  });

  it.each([
    ['sans compte public', null],
    ['avec un compte de l’ancien site qui n’a pas la bonne forme', 'https://exemple.test'],
  ])('n’ont ni OP.GG ni DPM %s', async (_case, mainRiotId) => {
    openPlayer(NOBODY, aCustomization({ mainRiotId }));

    await screen.findByRole('button', { name: 'Partager' });

    expect(names()).toEqual(['Partager']);
  });

  it.each([
    ['OP.GG', 'https://www.op.gg/summoners/euw/%C3%89t%C3%A9%20du%20Nord-EUW'],
    ['DPM', 'https://dpm.lol/%C3%89t%C3%A9%20du%20Nord-EUW'],
  ])('mènent à la page %s du compte, que le lecteur d’écran nomme', async (site, href) => {
    openPlayer(NOBODY, aCustomization({ mainRiotId: 'Été du Nord#EUW' }));

    const link = await screen.findByRole('link', {
      name: `${site}, compte Riot Été du Nord#EUW (nouvel onglet)`,
    });

    expect(link.getAttribute('href')).toBe(href);
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });
});

describe('la page d’un joueur qui n’a joué que hors saison', () => {
  it('garde son histoire tant que la fenêtre est ouverte, qui n’a pas de carte', async () => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aProfile({ season: null }),
          matches: [aMatch({ seasonId: null })],
          customization: aCustomization({ career: aCareer(null) }),
        },
      },
      auth: owner(),
    });

    await openDialog();

    expect(screen.getByRole('heading', { name: 'Toute son histoire' })).toBeDefined();
    expect(document.querySelector('.pch-frame')).toBeNull();
  });
});

describe('la carte d’un joueur, vue par tous', () => {
  it('montre le titre et le fond choisis', async () => {
    openPlayer(
      NOBODY,
      aCustomization({
        look: { title: 'regular', background: 'void' },
      }),
    );

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(cardTitle()).toBe('Habitué');
    expect(frame()?.getAttribute('data-background')).toBe('void');
  });

  it.each([
    ['le palier ne les permet plus', 65, { title: 'regular', background: 'void' }],
    ['ils viennent de l’ancien site', 92, { title: 'overlord', background: 'aurora' }],
  ])('garde l’allure de son palier quand %s', async (_case, rating, look) => {
    openPlayer(NOBODY, aCustomization({ look, career: aCareer(rating) }));

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(cardTitle()).toBeUndefined();
    expect(frame()?.hasAttribute('data-background')).toBe(false);
  });
});

describe('le bouton « Personnaliser »', () => {
  it.each<[string, AuthSource, PlayerCustomization | null]>([
    ['à un visiteur', NOBODY, aCustomization()],
    [
      'au propriétaire d’une autre carte',
      owner(
        {},
        {
          myCard: () => Promise.resolve({ playerId: 'p-2', nickname: 'Brise', seasonRating: null }),
        },
      ),
      aCustomization(),
    ],
    [
      'à un compte sans carte',
      owner({}, { myCard: () => Promise.resolve(null) }),
      aCustomization(),
    ],
    ['tant que la base en ligne n’est pas prête', owner(), null],
  ])('ne se montre pas %s', async (_case, auth, customization) => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aProfile(),
          matches: [],
          customization: customization ?? undefined,
        },
      },
      auth,
    });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole('button', { name: 'Personnaliser' })).toBeNull();
  });

  it('reste là sans carte cette saison : le joueur peut encore retirer son compte public', async () => {
    openPlayer(owner(), aCustomization({ career: aCareer(null) }), aProfile({ season: null }));

    const form = await openDialog();

    expect(form.getByText('Le titre s’affiche à partir du palier Argent.')).toBeDefined();
    expect(form.getByRole('textbox', { name: 'Ajouter un compte' })).toBeDefined();
  });
});

describe('choisir son titre et son fond', () => {
  it('la carte de la fenêtre montre les choix avant l’enregistrement, et seuls eux partent', async () => {
    const customizeCard = vi.fn<(change: CustomizationChange) => Promise<void>>(() =>
      Promise.resolve(),
    );
    openPlayer(owner({}, { customizeCard }));
    const form = await openDialog();

    fireEvent.click(form.getByRole('radio', { name: 'Habitué' }));
    fireEvent.click(form.getByRole('radio', { name: 'Désert' }));

    expect(cardTitle(preview())).toBe('Habitué');
    expect(preview()?.getAttribute('data-background')).toBe('desert');
    // Celle de la page, derrière, attend l'enregistrement.
    expect(cardTitle()).toBeUndefined();
    expect(customizeCard).not.toHaveBeenCalled();

    save();

    expect(await screen.findByText('Ta page est à jour.')).toBeDefined();
    expect(customizeCard.mock.calls).toEqual([[{ title: 'regular', background: 'desert' }]]);
    expect(cardTitle()).toBe('Habitué');
    expect(closed()).toBe(true);
  });

  it.each<[string, () => void]>([
    ['« Annuler »', () => fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))],
    ['Échap', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['un clic à côté', () => fireEvent.click(screen.getByRole('dialog'))],
  ])('%s ferme la fenêtre sans rien garder des choix en cours', async (_case, leave) => {
    openPlayer(owner(), aCustomization({ look: { title: 'rookie', background: null } }));
    const form = await openDialog();
    fireEvent.click(form.getByRole('radio', { name: 'Habitué' }));

    leave();

    expect(closed()).toBe(true);
    expect(cardTitle()).toBe('Recrue');
    await openDialog();
    expect(cardTitle(preview())).toBe('Recrue');
  });

  it('un texte sélectionné jusque hors de la fenêtre ne la ferme pas', async () => {
    openPlayer(owner());
    const form = await openDialog();

    fireEvent.mouseDown(form.getByRole('textbox', { name: 'Ajouter un compte' }));
    fireEvent.click(screen.getByRole('dialog'));

    expect(closed()).toBe(false);
  });

  it('ne propose que les titres débloqués, et dit comment débloquer les autres', async () => {
    openPlayer(owner());
    const form = await openDialog();

    expect(form.queryByRole('radio', { name: 'Vétéran' })).toBeNull();
    const locked = form.getByText(/^Titres à débloquer/).closest('details');
    const conditions = [...(locked?.querySelectorAll('li') ?? [])].map((li) => li.textContent);
    expect(conditions).toContain('Vétéran30 parties');
    expect(conditions).toContain('Le Mur2,5 morts par partie au plus · 5 parties');
  });

  it.each([
    ['sous Argent', 65],
    ['sans note de saison', null],
  ])('%s, nomme les titres déjà débloqués, sans pouvoir les choisir', async (_case, rating) => {
    openPlayer(owner(), aCustomization({ career: aCareer(rating) }));
    const form = await openDialog();

    expect(form.getByText('Titres déjà débloqués : Recrue, Habitué.')).toBeDefined();
    expect(form.queryByRole('radio', { name: 'Recrue' })).toBeNull();
  });

  it('sous Argent et sans titre débloqué, n’en annonce aucun', async () => {
    openPlayer(owner(), aCustomization({ career: aCareer(65, { games: 0 }) }));
    const form = await openDialog();

    expect(form.getByText('Le titre s’affiche à partir du palier Argent.')).toBeDefined();
    expect(form.queryByText(/Titres déjà débloqués/)).toBeNull();
  });

  it('sous Élite, dit d’où vient le fond ; un choix gardé se retire mais ne s’impose pas', async () => {
    const customizeCard = vi.fn<(change: CustomizationChange) => Promise<void>>(() =>
      Promise.resolve(),
    );
    const look = { title: 'regular', background: 'void' };
    openPlayer(owner({ look }, { customizeCard }), aCustomization({ look, career: aCareer(75) }));
    const form = await openDialog();

    expect(form.getByText('Le fond se choisit à partir du palier Élite.')).toBeDefined();
    expect(form.getByText(/Ton fond « Vide » est gardé/)).toBeDefined();
    expect(form.queryByRole('radio', { name: 'Vide' })).toBeNull();

    fireEvent.click(form.getByRole('radio', { name: 'Fond d’origine' }));
    save();

    await screen.findByText('Ta page est à jour.');
    expect(customizeCard.mock.calls).toEqual([[{ background: null }]]);
  });

  it('parle d’un titre de l’ancien site sans le nommer, et ne le renvoie pas', async () => {
    const customizeCard = vi.fn<(change: CustomizationChange) => Promise<void>>(() =>
      Promise.resolve(),
    );
    const look = { title: 'overlord', background: null };
    openPlayer(owner({ look }, { customizeCard }), aCustomization({ look }));
    const form = await openDialog();

    expect(form.getByText(/Le titre choisi sur l’ancien site est gardé/)).toBeDefined();
    save();

    await screen.findByText('Ta page est à jour.');
    expect(customizeCard).not.toHaveBeenCalled();
  });
});

describe('choisir les badges de sa carte (ADR 0078)', () => {
  const BADGES = [
    aBadge({ kind: 'champion', seasonId: 's-2' }),
    aBadge({ kind: 'flawless' }),
    aBadge({ kind: 'lan' }),
    aBadge({ kind: 'attendee' }),
    aBadge({ kind: 'podium' }),
  ];
  const onCard = (card = frame()) =>
    [...(card?.querySelectorAll('.pch-badge') ?? [])].map((badge) => badge.textContent);
  const box = (name: string) =>
    screen.getByRole<HTMLInputElement>('checkbox', { name: new RegExp(`^${name}`) });
  const checked = () =>
    screen
      .getAllByRole<HTMLInputElement>('checkbox')
      .filter((input) => input.checked)
      .map((input) => input.closest('label')?.querySelector('b')?.textContent);

  async function openBadges(
    chosenBadges: readonly string[] | undefined,
    badges: readonly BadgeWinView[] | undefined = BADGES,
    overrides: Partial<PlayerPageData> = {},
  ) {
    const customizeCard = vi.fn<(change: CustomizationChange) => Promise<void>>(() =>
      Promise.resolve(),
    );
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aProfile(),
          matches: [],
          customization: aCustomization({ chosenBadges }),
          badges,
          ...overrides,
        },
      },
      auth: owner({}, { customizeCard }),
    });
    return { form: await openDialog(), customizeCard };
  }

  it('sans choix, la carte montre ses trois plus rares de la saison, cochés dans la fenêtre', async () => {
    const { customizeCard } = await openBadges([]);

    expect(onCard()).toEqual(['Sans Faille', 'En LAN', 'Podium']);
    expect(checked()).toEqual(['Sans Faille', 'En LAN', 'Podium']);

    save();
    await screen.findByText('Ta page est à jour.');
    expect(customizeCard).not.toHaveBeenCalled();
  });

  it('la carte montre le choix avant l’enregistrement, et lui seul part au serveur', async () => {
    const { customizeCard } = await openBadges(['lan']);

    fireEvent.click(box('Champion'));

    expect(onCard(preview())).toEqual(['Champion', 'En LAN']);
    expect(onCard()).toEqual(['En LAN']);
    save();
    await screen.findByText('Ta page est à jour.');
    expect(customizeCard.mock.calls).toEqual([[{ badges: ['lan', 'champion'] }]]);
    expect(onCard()).toEqual(['Champion', 'En LAN']);
  });

  it('un quatrième badge remplace le dernier choisi', async () => {
    await openBadges(['champion', 'flawless', 'lan']);

    fireEvent.click(box('Présent'));

    expect(checked()).toEqual(['Champion', 'Sans Faille', 'Présent']);
    expect(screen.getByText(/^Sur ta carte/).textContent).toContain(
      'Champion, Sans Faille, Présent',
    );
  });

  it('tout décocher rend à la carte ses plus rares, et le dit', async () => {
    const { customizeCard } = await openBadges(['champion']);

    fireEvent.click(box('Champion'));

    expect(checked()).toEqual([]);
    expect(onCard(preview())).toEqual(['Sans Faille', 'En LAN', 'Podium']);
    expect(screen.getByText(/ta carte montre tes badges les plus rares/)).toBeDefined();
    save();
    await screen.findByText('Ta page est à jour.');
    expect(customizeCard.mock.calls).toEqual([[{ badges: [] }]]);
  });

  it('sans carte cette saison, il choisit quand même parmi ceux d’avant', async () => {
    await openBadges([], [aBadge({ kind: 'champion', seasonId: 's-2' })], {
      profile: aProfile({ season: null }),
    });

    expect(box('Champion').checked).toBe(false);
  });

  it('sans carte cette saison, ne dit pas ce qu’elle montre', async () => {
    const { form } = await openBadges(['champion'], BADGES, {
      profile: aProfile({ season: null }),
    });

    expect(box('Champion').checked).toBe(true);
    expect(form.queryByText(/^Sur ta carte/)).toBeNull();
    expect(form.getByText(/Tu n’as pas de carte en ce moment/)).toBeDefined();

    fireEvent.click(box('Champion'));
    expect(form.queryByText(/ta carte montre/)).toBeNull();
  });

  it('dit ce que fait un quatrième badge, à qui en a plus de trois', async () => {
    const { form } = await openBadges([]);
    expect(form.getByText('Un quatrième remplace le dernier coché.')).toBeDefined();
    cleanup();

    const few = await openBadges([], BADGES.slice(0, 3));
    expect(few.form.queryByText(/Un quatrième/)).toBeNull();
  });

  it('sans aucun badge, le dit', async () => {
    const { form } = await openBadges([], []);

    expect(form.getByText(/Tu n’as pas encore gagné de badge/)).toBeDefined();
  });

  it.each([
    ['la base en ligne ne montre pas les choix', undefined, BADGES],
    ['les badges ne se lisent pas', [], undefined],
  ] as const)('ne propose rien quand %s', async (_case, chosen, badges) => {
    openSite('/player/p-lanterne', {
      players: {
        'p-lanterne': {
          profile: aProfile(),
          matches: [],
          customization: aCustomization({ chosenBadges: chosen }),
          badges,
        },
      },
      auth: owner(),
    });
    const form = await openDialog();

    expect(form.queryByText(/badges de ta carte/)).toBeNull();
    expect(form.getByRole('radio', { name: 'Habitué' })).toBeDefined();
  });
});

describe('ses comptes Riot', () => {
  const ACCOUNTS = [
    { riotId: 'Lanterne#EUW', main: true },
    { riotId: 'Veilleuse#EUW', main: false },
  ];
  const add = (riotId: string) => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Ajouter un compte' }), {
      target: { value: riotId },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
  };
  const field = () => screen.getByRole('textbox', { name: 'Ajouter un compte' });

  /** La fenêtre ouverte, et ce qui part au serveur. */
  async function openAccounts(riotAccounts: MyCustomization['riotAccounts']) {
    const customizeCard = vi.fn<(change: CustomizationChange) => Promise<void>>(() =>
      Promise.resolve(),
    );
    openPlayer(owner({ riotAccounts }, { customizeCard }));
    const form = await openDialog();
    const sent = async () => {
      save();
      await screen.findByText('Ta page est à jour.');
      return customizeCard.mock.calls;
    };
    return { form, customizeCard, sent };
  }

  it('dit avant d’enregistrer lequel est public et lesquels ne le sont pas', async () => {
    const { form } = await openAccounts(ACCOUNTS);

    expect(form.getByText(/Ton compte principal est public.*visibles que de toi/)).toBeDefined();
    expect(
      form.getByRole<HTMLInputElement>('radio', {
        name: 'Lanterne#EUW\u00a0: compte principal, public',
      }).checked,
    ).toBe(true);
  });

  it('le premier ajouté devient le principal, et se montre sur le profil une fois enregistré', async () => {
    const { sent } = await openAccounts([]);

    add(' Lanterne #EUW ');
    add('Veilleuse#EUW');

    expect(await sent()).toEqual([[{ riotAccounts: ACCOUNTS }]]);
    expect(screen.getByRole('link', { name: /^OP\.GG.*Lanterne#EUW/ })).toBeDefined();
    expect(screen.queryByText(/Veilleuse/)).toBeNull();
  });

  it('prévient, avant tout ajout, que le premier compte sera public, et comment l’éviter', async () => {
    const { form } = await openAccounts([]);

    expect(
      form.getByText(/Le premier compte que tu ajoutes devient le principal, donc public/),
    ).toBeDefined();
    expect(form.getByText(/choisis « Aucun compte public »/)).toBeDefined();
  });

  it('un compte écrit sans cliquer « Ajouter » est enregistré aussi', async () => {
    const { sent } = await openAccounts([]);
    fireEvent.change(field(), { target: { value: 'Lanterne#EUW' } });

    expect(await sent()).toEqual([[{ riotAccounts: [ACCOUNTS[0]] }]]);
  });

  it('la touche Entrée ajoute le compte sans rien enregistrer', async () => {
    const { form, customizeCard } = await openAccounts([]);
    fireEvent.change(field(), { target: { value: 'Lanterne#EUW' } });

    fireEvent.keyDown(field(), { key: 'Enter' });

    expect(form.getByRole('button', { name: 'Retirer Lanterne#EUW' })).toBeDefined();
    expect(customizeCard).not.toHaveBeenCalled();
  });

  it('retirer le principal ne publie pas un autre compte à sa place', async () => {
    const { form, sent } = await openAccounts(ACCOUNTS);

    fireEvent.click(form.getByRole('button', { name: 'Retirer Lanterne#EUW' }));

    expect(form.getByRole<HTMLInputElement>('radio', { name: 'Aucun compte public' }).checked).toBe(
      true,
    );
    expect(document.activeElement).toBe(field());
    expect(await sent()).toEqual([[{ riotAccounts: [ACCOUNTS[1]] }]]);
  });

  it('se change de principal, ou n’en montre aucun', async () => {
    const { form, sent } = await openAccounts(ACCOUNTS);

    fireEvent.click(
      form.getByRole('radio', { name: 'Veilleuse#EUW\u00a0: compte principal, public' }),
    );
    fireEvent.click(form.getByRole('radio', { name: 'Aucun compte public' }));

    expect(await sent()).toEqual([
      [{ riotAccounts: ACCOUNTS.map(({ riotId }) => ({ riotId, main: false })) }],
    ]);
  });

  it.each([
    ['sans dièse', 'Lanterne', /sous la forme Nom#TAG/],
    ['déjà là', 'lanterne#euw', /déjà dans ta liste/],
  ])('refuse un compte %s, et ramène au champ', async (_case, riotId, message) => {
    const { customizeCard } = await openAccounts(ACCOUNTS);

    add(riotId);

    expect(screen.getByRole('alert').textContent).toMatch(message);
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field());
    save();
    expect(customizeCard).not.toHaveBeenCalled();
  });

  it('nomme un compte de l’ancien site que le serveur refuserait', async () => {
    const { customizeCard } = await openAccounts([{ riotId: 'sans-tag', main: true }]);

    add('Lanterne#EUW');
    save();

    expect(screen.getByRole('alert').textContent).toMatch(
      /«\u00a0sans-tag\u00a0» n’est pas un compte valide/,
    );
    expect(customizeCard).not.toHaveBeenCalled();
  });

  it('s’arrête à dix comptes', async () => {
    await openAccounts(
      Array.from({ length: 10 }, (_, i) => ({ riotId: `Lanterne${String(i)}#EUW`, main: false })),
    );

    add('Lanterne#EUW');

    expect(screen.getByRole('alert').textContent).toBe('Tu peux enregistrer 10 comptes au plus.');
  });
});

it('se ferme quand le bouton Retour mène à une autre saison du même joueur', async () => {
  openPlayer(owner());
  await opener();
  goTo('/player/p-lanterne?season=s-1');
  await openDialog();

  goBack();

  expect(closed()).toBe(true);
});

describe('ce qui peut mal se passer', () => {
  it.each<[string, AuthSource['myCustomization']]>([
    ['pendant la lecture', () => new Promise(() => undefined)],
    ['quand la lecture échoue', () => Promise.reject(new Error('Réseau coupé.'))],
    [
      'quand la session a expiré',
      () => Promise.reject(new CommandFailed('Expirée', 'unauthenticated')),
    ],
  ])('la fenêtre a un bouton « Fermer » %s', async (_case, myCustomization) => {
    openPlayer(owner({}, { myCustomization }));
    fireEvent.click(await opener());
    await act(() => Promise.resolve());

    fireEvent.click(within(await dialog()).getByRole('button', { name: 'Fermer' }));

    expect(closed()).toBe(true);
  });

  it('une fois les choix lus, « Fermer » disparaît et rend le focus au titre', async () => {
    let answer: (mine: MyCustomization) => void = () => undefined;
    const myCustomization = () =>
      new Promise<MyCustomization>((resolve) => {
        answer = resolve;
      });
    openPlayer(owner({}, { myCustomization }));
    fireEvent.click(await opener());
    const form = within(await dialog());
    form.getByRole('button', { name: 'Fermer' }).focus();

    answer({ look: NO_LOOK, riotAccounts: [] });

    await form.findByRole('button', { name: 'Annuler' });
    expect(form.queryByRole('button', { name: 'Fermer' })).toBeNull();
    expect(document.activeElement?.textContent).toBe('Personnaliser ma page');
  });

  it('dit que les choix chargent, puis qu’ils n’ont pas pu être lus, et les relit', async () => {
    let fail: (error: Error) => void = () => undefined;
    const myCustomization = vi
      .fn<AuthSource['myCustomization']>()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            fail = reject;
          }),
      )
      .mockResolvedValue({ look: NO_LOOK, riotAccounts: [] });
    openPlayer(owner({}, { myCustomization }));
    fireEvent.click(await opener());

    expect(within(await dialog()).getByRole('status').textContent).toBe('Chargement…');
    fail(new Error('Réseau coupé.'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/n’ont pas pu être chargés/);

    fireEvent.click(within(await dialog()).getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('button', { name: 'Enregistrer' })).toBeDefined();
  });

  it('une connexion expirée propose de se reconnecter, et de revenir ici', async () => {
    const signIn = vi.fn(() => Promise.reject(new Error('Discord injoignable.')));
    openPlayer(
      owner(
        {},
        {
          signIn,
          myCustomization: () => Promise.reject(new CommandFailed('Expirée', 'unauthenticated')),
        },
      ),
    );
    fireEvent.click(await opener());

    expect((await screen.findByRole('alert')).textContent).toMatch(/Ta connexion a expiré/);
    fireEvent.click(screen.getByRole('button', { name: 'Se reconnecter' }));

    expect(sessionStorage.getItem('arrakis_return')).toBe('/player/p-lanterne');
    expect(await screen.findByText('La connexion a échoué. Réessaie.')).toBeDefined();
  });

  it.each([
    ['option_locked', /ne permet plus ce titre, ce fond ou ces badges/],
    ['conflict', /comptes Riot n’est pas valide/],
    ['not_found', /Aucune carte n’est plus liée/],
    ['forbidden', /Discord/],
    ['unauthenticated', /Ta connexion a expiré/],
    [undefined, /n’ont pas été enregistrés/],
  ])('un refus du serveur (%s) se dit, sans perdre les choix', async (reason, message) => {
    const customizeCard = () => Promise.reject(new CommandFailed('Refus', reason));
    openPlayer(owner({}, { customizeCard }));
    const form = await openDialog();
    fireEvent.click(form.getByRole('radio', { name: 'Habitué' }));

    save();

    expect((await screen.findByRole('alert')).textContent).toMatch(message);
    expect(form.getByRole<HTMLInputElement>('radio', { name: 'Habitué' }).checked).toBe(true);
    expect(cardTitle(preview())).toBe('Habitué');
  });

  it.each<[string, () => void]>([
    ['Échap', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['« Annuler »', () => fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))],
    ['un clic à côté', () => fireEvent.click(screen.getByRole('dialog'))],
    [
      'le navigateur, de force,',
      () => {
        screen.getByRole<HTMLDialogElement>('dialog').close();
      },
    ],
  ])('%s ne ferme pas la fenêtre pendant un envoi', async (_case, leave) => {
    openPlayer(owner({}, { customizeCard: () => new Promise(() => undefined) }));
    const form = await openDialog();
    fireEvent.click(form.getByRole('radio', { name: 'Habitué' }));
    save();

    leave();

    expect(form.getByRole('button', { name: 'Enregistrement…' })).toBeDefined();
    expect(screen.getByRole<HTMLDialogElement>('dialog').open).toBe(true);
  });

  it('pendant l’envoi, rien ne change et rien ne part deux fois', async () => {
    let answer: () => void = () => undefined;
    const customizeCard = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          answer = resolve;
        }),
    );
    openPlayer(owner({}, { customizeCard }));
    const form = await openDialog();
    const title = form.getByRole<HTMLInputElement>('radio', { name: 'Habitué' });
    fireEvent.click(title);
    save();

    const sending = await form.findByRole('button', { name: 'Enregistrement…' });
    fireEvent.click(sending);
    expect(title.closest('fieldset:disabled')).not.toBeNull();
    expect(customizeCard).toHaveBeenCalledOnce();

    act(() => {
      answer();
    });
    await waitFor(() => {
      expect(screen.getByText('Ta page est à jour.')).toBeDefined();
    });
  });
});

it('existe aussi en anglais', async () => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
  openPlayer(owner());

  fireEvent.click(await screen.findByRole('button', { name: 'Customise' }));
  const form = within(await screen.findByRole('dialog', { name: 'Customise my page' }));

  expect(await form.findByRole('radio', { name: 'Regular' })).toBeDefined();
  expect(form.getByText(/Only you can see your other accounts/)).toBeDefined();
  expect(form.getByText(/The first account you add becomes the main one, so public/)).toBeDefined();
  expect([...document.querySelectorAll('.cc-locked li')].map((li) => li.textContent)).toContain(
    'The Wall2.5 deaths per game at most · 5 games',
  );
});
