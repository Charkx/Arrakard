import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { DesiredRole } from '@arrakis/backend/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed } from '#src/data/admin-source.ts';
import type { MyCard, SignedInUser } from '#src/data/auth-source.ts';
import type { EditionHeader } from '#src/features/edition/edition.ts';
import type { RegisteredPlayer } from '#src/shared/registration/registration.ts';
import { announced, forever } from '#support/page-states.ts';
import { anUpcomingInhouse, NOBODY, openSite, type SiteData } from '#support/render.tsx';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T21:40:00Z') });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

const MEMBER: SignedInUser = {
  accountId: 'u-1',
  name: 'Lanterne',
  role: 'member',
  adminExpired: false,
};
const CARD: MyCard = {
  playerId: 'p-lanterne',
  nickname: 'Lanterne',
  seasonRating: { rating: 80, tier: 'gold' },
};

const aRegistered = (overrides: Partial<RegisteredPlayer> = {}): RegisteredPlayer => ({
  playerId: null,
  nickname: 'Hublot',
  role: 'TOP',
  rating: null,
  tier: null,
  teamTag: null,
  ...overrides,
});

/** Un serveur simulé : ses inscrits, et l'inscription du compte connecté. */
function aServer({
  user = MEMBER,
  card = CARD,
  mine = null,
  others = [],
}: {
  readonly user?: SignedInUser | null;
  readonly card?: MyCard | null;
  readonly mine?: DesiredRole | null;
  readonly others?: readonly RegisteredPlayer[];
} = {}) {
  let role = mine;
  const auth = {
    ...NOBODY,
    hasSavedSession: () => user !== null,
    currentUser: () => Promise.resolve(user),
    myCard: () => Promise.resolve(card),
    myRegistration: vi.fn(() => Promise.resolve(role)),
    signIn: vi.fn(() => Promise.resolve()),
    register: vi.fn((_editionId: string, wanted: DesiredRole) => {
      role = wanted;
      return Promise.resolve();
    }),
    unregister: vi.fn(() => {
      role = null;
      return Promise.resolve();
    }),
  };
  const registrations = vi.fn(() =>
    Promise.resolve([
      ...others,
      ...(role === null ? [] : [aRegistered({ nickname: user?.name ?? '', role })]),
    ]),
  );
  return { auth, registrations };
}

/** Ouvre la page d'une In House dans cinq jours, sur ce serveur. */
const openInhouse = (
  { auth, registrations }: Pick<SiteData, 'auth' | 'registrations'>,
  header: Partial<EditionHeader> = {},
) =>
  openSite('/event/e-1', {
    ...(auth && { auth }),
    ...(registrations !== undefined && { registrations }),
    editions: { 'e-1': anUpcomingInhouse(header) },
  });

const button = (name: string) => screen.findByRole<HTMLButtonElement>('button', { name });
/** Le titre de la section des inscrits. */
const title = () => screen.queryByRole('heading', { level: 2, name: /^Inscrits/ })?.textContent;

describe('les inscrits à une édition', () => {
  it('se comptent sur la capacité, de la plus haute note à la plus basse, puis ceux sans note', async () => {
    openInhouse(
      aServer({
        user: null,
        others: [
          aRegistered({ nickname: 'Hublot', role: 'FILL' }),
          aRegistered({ nickname: 'Cabestan', playerId: 'p-c', rating: 69, tier: 'bronze' }),
          aRegistered({
            nickname: 'Hauban',
            playerId: 'p-h',
            role: 'JGL',
            rating: 91,
            tier: 'elite',
            teamTag: 'PHA',
          }),
          aRegistered({ nickname: 'Ancre', playerId: 'p-a', role: 'SUP' }),
        ],
      }),
      { capacity: 40 },
    );

    const list = await screen.findByRole('list', { name: 'Inscrits' });
    expect(title()).toBe('Inscrits · 4 / 40');
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => [...item.querySelectorAll('[data-part]')].map((part) => part.textContent)),
    ).toEqual([
      ['Hauban', 'Jungle · PHA', '91'],
      ['Cabestan', 'Top', '69'],
      ['Ancre', 'Support'],
      ['Hublot', 'Peu importe'],
    ]);
    expect(within(list).getByRole('link', { name: 'Hauban' }).getAttribute('href')).toBe(
      '/player/p-h',
    );
    expect(within(list).queryByRole('link', { name: 'Hublot' })).toBeNull();
  });

  it('deux inscrits sans carte peuvent porter le même nom', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    openInhouse(aServer({ user: null, others: [aRegistered(), aRegistered({ role: 'MID' })] }));

    const list = await screen.findByRole('list', { name: 'Inscrits' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(errors).not.toHaveBeenCalled();
  });

  it('sans capacité, se comptent seuls ; sans inscrit, la page le dit', async () => {
    openInhouse(aServer({ user: null }));

    expect(await screen.findByText('Personne n’est encore inscrit.')).toBeDefined();
    expect(title()).toBe('Inscrits · 0');
    expect(screen.getByText('Inscriptions ouvertes')).toBeDefined();
  });

  it('un échec de lecture se dit, sans cacher la page', async () => {
    openInhouse({ registrations: () => Promise.reject(new Error('Base injoignable')) });

    expect(await screen.findByText('Les inscrits n’ont pas pu être chargés.')).toBeDefined();
    expect(screen.getByRole('heading', { level: 1 })).toBeDefined();
  });

  it('gardent leur place pendant la lecture, sans la redire', async () => {
    openInhouse({ registrations: forever });

    await screen.findByRole('heading', { level: 1, name: 'ArrakIn House #6' });
    expect(title()).toBe('Inscrits');
    expect(document.querySelector('.ak-empty-block')).not.toBeNull();
    expect(announced()).toEqual([]);
  });

  it('« Réessayer » ne relit qu’eux, et garde le bouton d’inscription', async () => {
    const { auth, registrations } = aServer({ others: [aRegistered()] });
    registrations.mockRejectedValueOnce(new Error('Base injoignable'));
    openInhouse({ auth, registrations });
    const retry = await button('Réessayer');
    await button('S’inscrire');

    fireEvent.click(retry);

    expect(screen.getByRole('button', { name: 'S’inscrire' })).toBeDefined();
    expect(await screen.findByRole('list', { name: 'Inscrits' })).toBeDefined();
    expect(registrations).toHaveBeenCalledTimes(2);
  });

  it('tant que la base en ligne n’a pas la vue, ni bouton ni section', async () => {
    openInhouse({ registrations: () => Promise.resolve(null) });

    expect(await screen.findByText('À venir')).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /inscrire/ })).toBeNull();
      expect(title()).toBeUndefined();
    });
  });

  it.each<[string, Partial<EditionHeader>]>([
    ['un tournoi', { type: 'tournament' }],
    ['une saison close', { seasonClosed: true }],
    ['des résultats publiés', { date: '2026-12-15', hasPublishedResults: true }],
  ])('%s : ni bouton, ni section, ni lecture', async (_case, header) => {
    const server = aServer();
    openInhouse(server, header);

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: /inscrire/ })).toBeNull();
    expect(title()).toBeUndefined();
    expect(server.registrations).not.toHaveBeenCalled();
  });
});

describe('le jour de la soirée', () => {
  it('la liste reste, sans bouton, et sans dire les inscriptions ouvertes', async () => {
    const { auth, registrations } = aServer({ mine: 'MID', others: [aRegistered()] });
    openInhouse({ auth, registrations }, { date: '2026-12-15' });

    expect(await screen.findByRole('list', { name: 'Inscrits' })).toBeDefined();
    expect(title()).toBe('Inscrits · 2');
    expect(screen.queryByRole('button', { name: /inscri|Modifier/ })).toBeNull();
    expect(screen.queryByText('Inscriptions ouvertes')).toBeNull();
    expect(auth.myRegistration).not.toHaveBeenCalled();
  });
});

describe('s’inscrire à une édition', () => {
  it('mène un visiteur à la connexion, et retient l’édition', async () => {
    const { auth, registrations } = aServer({ user: null });
    openInhouse({ auth, registrations });

    fireEvent.click(await button('S’inscrire avec Discord'));

    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem('arrakis_return')).toBe('/event/e-1');
  });

  it('dit que Discord ne répond pas', async () => {
    const { auth, registrations } = aServer({ user: null });
    auth.signIn.mockRejectedValueOnce(new Error('Discord injoignable'));
    openInhouse({ auth, registrations });
    const signIn = await button('S’inscrire avec Discord');
    signIn.focus();

    fireEvent.click(signIn);

    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué. Réessaie.');
    await waitFor(() => {
      expect(document.activeElement).toBe(signIn);
    });
  });

  it('un membre choisit un rôle, confirme, et paraît dans la liste', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations });
    const toggle = await button('S’inscrire');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const choices = screen.getByRole('group', { name: 'Quel rôle veux-tu jouer ?' });
    expect(
      within(choices)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Top', 'Jungle', 'Mid', 'ADC', 'Support', 'Peu importe']);
    expect((await button('Confirmer')).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Jungle' }));
    fireEvent.click(await button('Confirmer'));

    expect(await screen.findByText('Tu es inscrit · Jungle')).toBeDefined();
    expect(auth.register).toHaveBeenCalledExactlyOnceWith('e-1', 'JGL');
    expect(title()).toBe('Inscrits · 1');
    expect(screen.queryByRole('radio')).toBeNull();
    const change = await button('Modifier');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(change);
    });
  });

  it('« Annuler » referme le choix sans rien envoyer', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations });
    const toggle = await button('S’inscrire');
    fireEvent.click(toggle);

    fireEvent.click(await button('Annuler'));

    expect(screen.queryByRole('radio')).toBeNull();
    expect(document.activeElement).toBe(toggle);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('Échap referme le choix et rend le focus au bouton', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations });
    const toggle = await button('S’inscrire');
    fireEvent.click(toggle);

    fireEvent.keyDown(screen.getByRole('radio', { name: 'Jungle' }), { key: 'Escape' });

    expect(screen.queryByRole('radio')).toBeNull();
    expect(document.activeElement).toBe(toggle);
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('Échap referme aussi le choix après un clic ailleurs dans la page', async () => {
    openInhouse(aServer());
    const toggle = await button('S’inscrire');
    fireEvent.click(toggle);

    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(screen.queryByRole('radio')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('un inscrit change de rôle, à partir du sien', async () => {
    const { auth, registrations } = aServer({ mine: 'MID' });
    openInhouse({ auth, registrations });
    await screen.findByText('Tu es inscrit · Mid');

    fireEvent.click(await button('Modifier'));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Mid' }).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Peu importe' }));
    fireEvent.click(await button('Confirmer'));

    expect(await screen.findByText('Tu es inscrit · Peu importe')).toBeDefined();
    expect(auth.register).toHaveBeenCalledExactlyOnceWith('e-1', 'FILL');
  });

  it('un inscrit annule, et sa place se libère', async () => {
    const { auth, registrations } = aServer({ mine: 'MID' });
    openInhouse({ auth, registrations }, { capacity: 1 });
    await screen.findByText('Tu es inscrit · Mid');

    fireEvent.click(await button('Annuler mon inscription'));

    const register = await button('S’inscrire');
    // Le bouton paraît juste avant de recevoir le focus.
    await waitFor(() => {
      expect(document.activeElement).toBe(register);
    });
    expect(auth.unregister).toHaveBeenCalledExactlyOnceWith('e-1');
    expect(title()).toBe('Inscrits · 0 / 1');
  });

  it('sans carte liée, dit comment l’avoir, et laisse s’inscrire', async () => {
    openInhouse(aServer({ card: null }));

    expect(await screen.findByText(/tu paraîtras avec ton nom Discord/)).toBeDefined();
    expect((await button('S’inscrire')).disabled).toBe(false);
  });

  it('hors du Discord d’Arrakis, dit de le rejoindre puis de se reconnecter', async () => {
    const { auth, registrations } = aServer({ user: { ...MEMBER, role: null } });
    openInhouse({ auth, registrations });

    const join = await screen.findByRole('link', { name: 'Rejoindre le Discord' });
    expect(join.getAttribute('href')).toBe('https://discord.com/invite/arrakisesport');
    expect(screen.queryByRole('button', { name: 'S’inscrire' })).toBeNull();
    auth.signIn.mockRejectedValueOnce(new Error('Discord injoignable'));
    const again = await button('Se reconnecter');
    fireEvent.click(again);
    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué. Réessaie.');
    expect(auth.signIn).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(document.activeElement).toBe(again);
    });
  });

  it.each([
    ['un visiteur', null],
    ['un membre', MEMBER],
  ])('une édition pleine le dit à %s', async (_who, user) => {
    openInhouse(aServer({ user, others: [aRegistered()] }), { capacity: 1 });

    expect((await button('Complet')).disabled).toBe(true);
    expect(screen.queryByText('Inscriptions ouvertes')).toBeNull();
    expect(title()).toBe('Inscrits · 1 / 1');
  });

  it('une édition pleine laisse un visiteur se connecter, pour gérer son inscription', async () => {
    const { auth, registrations } = aServer({ user: null, others: [aRegistered()] });
    openInhouse({ auth, registrations }, { capacity: 1 });

    fireEvent.click(await button('Déjà inscrit ? Connecte-toi'));

    expect(auth.signIn).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem('arrakis_return')).toBe('/event/e-1');
  });

  it('la dernière place prise entre-temps : le focus reste sur le panneau, qui le dit', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations }, { capacity: 1 });
    fireEvent.click(await button('S’inscrire'));
    fireEvent.click(screen.getByRole('radio', { name: 'Top' }));
    auth.register.mockRejectedValueOnce(new CommandFailed('Pleine', 'edition_full'));
    registrations.mockResolvedValue([aRegistered()]);
    fireEvent.click(await button('Confirmer'));

    const alert = await screen.findByRole('alert');
    expect((await button('Complet')).disabled).toBe(true);
    await waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
    });
    expect(document.activeElement?.contains(alert)).toBe(true);
  });

  it('une édition pleine laisse un inscrit changer de rôle', async () => {
    openInhouse(aServer({ mine: 'TOP' }), { capacity: 1 });

    expect((await button('Modifier')).disabled).toBe(false);
  });

  it.each([
    ['edition_full', /La dernière place vient d’être prise/],
    ['forbidden', /réservée aux membres du Discord/],
    ['conflict', /Les inscriptions sont fermées/],
    ['season_closed', /Les inscriptions sont fermées/],
    [undefined, /Ta demande n’a pas abouti/],
  ])('explique un refus du serveur (%s), et relit les inscrits', async (reason, message) => {
    const { auth, registrations } = aServer();
    auth.register.mockRejectedValueOnce(new CommandFailed('refus', reason));
    openInhouse({ auth, registrations });
    fireEvent.click(await button('S’inscrire'));
    fireEvent.click(screen.getByRole('radio', { name: 'Top' }));
    fireEvent.click(await button('Confirmer'));

    expect((await screen.findByRole('alert')).textContent).toMatch(message);
    expect(registrations).toHaveBeenCalledTimes(2);
  });

  it('sa connexion disparue pendant qu’il choisit, un membre peut se reconnecter', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations });
    fireEvent.click(await button('S’inscrire'));
    fireEvent.click(screen.getByRole('radio', { name: 'Top' }));
    auth.register.mockRejectedValueOnce(new CommandFailed('refus', 'unauthenticated'));
    auth.myRegistration.mockRejectedValueOnce(new CommandFailed('refus', 'unauthenticated'));
    fireEvent.click(await button('Confirmer'));

    expect((await screen.findByRole('alert')).textContent).toMatch(/Ta connexion a expiré/);
    expect(screen.queryByText(/On n’a pas pu savoir/)).toBeNull();
    const again = await button('Se reconnecter');
    await waitFor(() => {
      expect(document.activeElement).toBe(again);
    });
    fireEvent.click(again);
    expect(auth.signIn).toHaveBeenCalledOnce();
  });

  it('sa connexion disparue avant la lecture de son inscription, un membre le sait aussi', async () => {
    const { auth, registrations } = aServer();
    auth.myRegistration.mockRejectedValue(new CommandFailed('refus', 'unauthenticated'));
    openInhouse({ auth, registrations });

    expect((await screen.findByRole('alert')).textContent).toMatch(/Ta connexion a expiré/);
    expect(await button('Se reconnecter')).toBeDefined();
  });

  it('une réponse perdue après coup : l’inscription est faite, sans parler d’échec', async () => {
    const { auth, registrations } = aServer();
    openInhouse({ auth, registrations });
    fireEvent.click(await button('S’inscrire'));
    fireEvent.click(screen.getByRole('radio', { name: 'Top' }));
    const answer = auth.register.getMockImplementation();
    auth.register.mockImplementationOnce(async (editionId, role) => {
      await answer?.(editionId, role);
      throw new TypeError('Failed to fetch');
    });
    fireEvent.click(await button('Confirmer'));

    expect(await screen.findByText('Tu es inscrit · Top')).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('déjà désinscrit depuis un autre onglet : l’écran montre l’état réel, pas un échec', async () => {
    const { auth, registrations } = aServer({ mine: 'MID' });
    openInhouse({ auth, registrations });
    await screen.findByText('Tu es inscrit · Mid');
    const answer = auth.unregister.getMockImplementation();
    auth.unregister.mockImplementationOnce(async () => {
      await answer?.();
      throw new CommandFailed('Tu n’es pas inscrit.', 'already_done');
    });
    fireEvent.click(await button('Annuler mon inscription'));

    expect(await button('S’inscrire')).toBeDefined();
    expect(screen.queryByText(/Tu es inscrit/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ni réponse ni relecture : dit seulement qu’on ne sait pas', async () => {
    const { auth, registrations } = aServer({ mine: 'MID' });
    openInhouse({ auth, registrations });
    await screen.findByText('Tu es inscrit · Mid');
    auth.unregister.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    auth.myRegistration.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fireEvent.click(await button('Annuler mon inscription'));

    expect(await screen.findByText(/On n’a pas pu savoir si tu es inscrit/)).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('une inscription illisible ne se présente pas comme une absence d’inscription', async () => {
    const { auth, registrations } = aServer();
    auth.myRegistration.mockRejectedValue(new Error('Fonction absente'));
    openInhouse({ auth, registrations });

    expect(await screen.findByText(/On n’a pas pu savoir si tu es inscrit/)).toBeDefined();
    expect(screen.queryByRole('button', { name: 'S’inscrire' })).toBeNull();
  });

  it('se lit en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openInhouse(aServer({ mine: 'FILL' }));

    expect(await screen.findByText('You are registered · Any role')).toBeDefined();
    expect(await button('Cancel my registration')).toBeDefined();
  });
});
