import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '#src/data/data-source.ts';
import { adminAuth } from '#support/edition-matches.ts';
import { announced, down, forever, pageTitle, retryButton } from '#support/page-states.ts';
import {
  anAlbum,
  aHeader,
  aProfile,
  aRecap,
  aTeam,
  goBack,
  openSite,
  REFUSED,
} from '#support/render.tsx';

function givenBrowserLanguage(language: string) {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
}

/** Un navigateur qui refuse le stockage local : navigation privée, réglage strict. */
function givenStorageIsBlocked() {
  const refuse = () => {
    throw new DOMException('Stockage refusé', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
}

function switchLanguage() {
  fireEvent.click(screen.getByRole('button', { name: /Switch to English|Passer en français/ }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('le site', () => {
  it('dit qu’une adresse inconnue ne mène à rien, sans la changer', () => {
    givenBrowserLanguage('fr-FR');

    openSite('/une-page-de-la-v1');

    expect(pageTitle()).toBe('Page introuvable');
    expect(document.title).toBe('Page introuvable · Arrakis');
    expect(screen.getByTestId('address').textContent).toBe('/une-page-de-la-v1');
  });

  it('ramène à l’accueil depuis une adresse inconnue, et Retour y revient', () => {
    givenBrowserLanguage('fr-FR');
    openSite('/une-page-de-la-v1');

    fireEvent.click(screen.getByRole('link', { name: '← Aller à l’accueil' }));
    expect(screen.getByTestId('address').textContent).toBe('/');

    goBack();
    expect(pageTitle()).toBe('Page introuvable');
  });

  it('garde ses barres et son pied de page à une adresse inconnue', () => {
    givenBrowserLanguage('fr-FR');

    openSite('/une-page-de-la-v1');

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeDefined();
    expect(screen.getByRole('contentinfo')).toBeDefined();
  });

  it('ouvre l’accueil à l’adresse du fichier, /index.html', () => {
    openSite('/index.html');

    expect(screen.getByTestId('address').textContent).toBe('/');
  });

  it.each([
    ['plein sur l’accueil', '/', 'full'],
    ['atténué sur une autre page', '/leaderboard', 'dimmed'],
  ])('a un fond Flux %s, dès le premier rendu', (_case, address, intensity) => {
    const seen: string[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      seen.push(this.className);
      return null;
    });

    openSite(address);

    expect(seen).toEqual([`flux flux--${intensity}`]);
  });

  it('s’affiche en français pour un navigateur en français', () => {
    givenBrowserLanguage('fr-FR');

    openSite('/leaderboard');

    expect(pageTitle()).toBe('Classement');
  });

  it('s’affiche en anglais pour un navigateur dans une autre langue', () => {
    givenBrowserLanguage('de-DE');

    openSite('/leaderboard');

    expect(pageTitle()).toBe('Leaderboard');
  });

  it('déclare sa langue dès le premier affichage', () => {
    givenBrowserLanguage('de-DE');

    openSite('/leaderboard');

    expect(document.documentElement.lang).toBe('en');
  });
});

describe('le bouton de langue', () => {
  it('passe le site du français à l’anglais', () => {
    givenBrowserLanguage('fr-FR');
    openSite('/leaderboard');

    switchLanguage();

    expect(pageTitle()).toBe('Leaderboard');
  });

  it('change aussi la langue que la page déclare', () => {
    givenBrowserLanguage('fr-FR');
    openSite('/leaderboard');

    switchLanguage();

    expect(document.documentElement.lang).toBe('en');
  });

  // Un vrai rechargement est simulé : le site est retiré, puis affiché de nouveau.
  it('garde le choix au rechargement de la page', () => {
    givenBrowserLanguage('fr-FR');
    const firstVisit = openSite('/leaderboard');
    switchLanguage();
    firstVisit.unmount();

    openSite('/leaderboard');

    expect(pageTitle()).toBe('Leaderboard');
  });

  it('fonctionne même si le navigateur refuse de garder le choix', () => {
    givenBrowserLanguage('fr-FR');
    givenStorageIsBlocked();
    openSite('/leaderboard');

    switchLanguage();

    expect(pageTitle()).toBe('Leaderboard');
  });
});

const EDITION = {
  edition: aHeader(),
  standings: [],
  matches: [],
  scheduledMatches: [],
  participants: [],
  eventMvpProfileId: null,
  topRiser: null,
  lastRecapId: null,
  cards: [],
  teamColors: [],
};
const SEASON = { seasonName: 'Saison 3', entries: [], players: [], teamColors: [] };
const HOME = {
  editions: [],
  players: [],
  plannedEndDate: null,
  lastRecap: null,
  playedEditions: [],
  mostEventMvps: null,
  league: null,
  seasonUnread: false,
  leagueUnread: false,
};
const PLAYER = { profile: aProfile(), matches: [] };

/** Chaque page publique qui lit la base : son titre en attendant, un texte une fois lue, la réponse. */
const PAGES: readonly [string, string, keyof DataSource, string, RegExp, unknown][] = [
  ['l’accueil', '/', 'loadHome', 'Accueil', /Aucun événement à venir/, HOME],
  ['le classement', '/leaderboard', 'loadLeaderboard', 'Classement', /La saison commence/, SEASON],
  ['les joueurs', '/players', 'loadGallery', 'Joueurs', /La saison commence/, SEASON],
  ['l’album', '/album', 'loadAlbum', 'Album de la saison', /Aucune carte/, anAlbum()],
  ['un profil', '/player/p-1', 'loadPlayer', 'Profil', /Les Phares/, PLAYER],
  ['une équipe', '/team/t-1', 'loadTeam', 'Équipe', /Les Phares/, aTeam()],
  ['les événements', '/events', 'loadEditions', 'Événements', /Aucun événement/, []],
  ['une édition', '/event/e-1', 'loadEdition', 'Événement', /ArrakIn House #5/, EDITION],
  ['les notes de patch', '/patch-notes', 'loadPatchNotes', 'Notes de patch', /v1\.0/, []],
  ['un récap', '/recap/r-1', 'loadRecap', 'Récap', /ArrakIn House #5/, aRecap()],
];

describe('le clavier et les lecteurs d’écran, d’une page à l’autre', () => {
  beforeEach(() => {
    givenBrowserLanguage('fr-FR');
  });

  it.each([
    ['/leaderboard', 'Classement · Arrakis'],
    ['/players', 'Joueurs · Arrakis'],
    ['/events', 'Événements · Arrakis'],
    ['/login', 'Connexion · Arrakis'],
  ])('nomme l’onglet : %s', (address, title) => {
    openSite(address);

    expect(document.title).toBe(title);
  });

  it('nomme l’onglet du joueur, une fois sa page lue', async () => {
    openSite('/player/p-1', { source: { loadPlayer: () => Promise.resolve(PLAYER) } });

    await waitFor(() => {
      expect(document.title).toBe(`${PLAYER.profile.nickname} · Arrakis`);
    });
  });

  it('« Aller au contenu » saute les menus, sans changer l’adresse', () => {
    openSite('/leaderboard');

    fireEvent.click(screen.getByRole('link', { name: 'Aller au contenu' }));

    expect(document.activeElement).toBe(screen.getByRole('main'));
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard');
  });

  it('repart du contenu quand le lien suivi a disparu avec sa page', async () => {
    openSite('/player/p-1', { source: { loadPlayer: () => Promise.resolve(PLAYER) } });
    // Le fil d'Ariane de l'attente est remplacé une fois le profil lu.
    await screen.findByRole('heading', { level: 1, name: PLAYER.profile.nickname });
    const link = within(screen.getByRole('main')).getByRole('link', { name: 'Joueurs' });
    link.focus();

    fireEvent.click(link);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('main'));
    });
  });

  it('une première visite renvoyée vers la connexion laisse Tab commencer en haut', async () => {
    openSite('/admin');

    await screen.findByRole('heading', { level: 1, name: 'Connexion' });
    expect(document.activeElement).toBe(document.body);
  });

  it('laisse le focus au lien de la barre qu’on vient de suivre', () => {
    openSite('/');
    const bar = screen.getByRole('navigation', { name: 'Navigation principale' });
    const link = within(bar).getByRole('link', { name: 'Classement' });
    link.focus();

    fireEvent.click(link);

    expect(document.activeElement).toBe(link);
  });
});

describe.each(PAGES)(
  '%s, quand la base tarde ou ne répond pas',
  (_name, address, read, title, content, answer) => {
    beforeEach(() => {
      givenBrowserLanguage('fr-FR');
    });

    it('garde son titre pendant l’attente, et la dit une seule fois', () => {
      openSite(address, { source: { [read]: forever } });

      expect(pageTitle()).toBe(title);
      expect(announced()).toEqual(['Chargement…']);
    });

    it('garde son titre en panne', async () => {
      openSite(address, { source: { [read]: down } });

      expect(await screen.findByRole('alert')).toBeDefined();
      expect(pageTitle()).toBe(title);
    });

    it('un double clic sur « Réessayer » ne relit qu’une fois, et on revoit le chargement', async () => {
      const reading = vi.fn(down);
      openSite(address, { source: { [read]: reading } });
      const retry = await retryButton();
      reading.mockClear().mockImplementation(forever);

      fireEvent.click(retry);
      fireEvent.click(retry);

      expect(reading).toHaveBeenCalledOnce();
      expect(announced()).toEqual(['Chargement…']);
    });

    it('s’affiche quand la base répond de nouveau', async () => {
      const reading = vi
        .fn<() => Promise<never>>(() => Promise.resolve(answer as never))
        .mockRejectedValueOnce(new Error('Base injoignable'));
      openSite(address, { source: { [read]: reading } });

      fireEvent.click(await retryButton());

      expect((await screen.findAllByText(content)).length).toBeGreaterThan(0);
      expect(screen.queryByRole('alert')).toBeNull();
    });
  },
);

describe.each([
  ['l’accueil admin', '/admin', 'editions', 'Espace admin'],
  ['une édition', '/admin/editions/e-1', 'editionForm', 'Modifier l’édition'],
  ['la saisie', '/admin/editions/e-1/match', 'editionForm', 'Saisir un match'],
  ['la correction', '/admin/editions/e-1/match/m-1', 'editionForm', 'Corriger un match'],
  ['les équipes', '/admin/teams', 'rosters', 'Équipes et rosters'],
  ['les profils', '/admin/profiles', 'profiles', 'Profils et Discord'],
] as const)('%s, quand la base tarde ou ne répond pas', (_name, address, read, title) => {
  const open = (reading: () => Promise<never>) =>
    openSite(address, {
      auth: adminAuth,
      admin: {
        ...REFUSED,
        activeSeason: () => Promise.resolve(null),
        latestRules: () => Promise.resolve({ rules: 'v1', formulaNumber: 0 }),
        [read]: reading,
      },
    });
  beforeEach(() => {
    givenBrowserLanguage('fr-FR');
  });

  it('garde son titre pendant l’attente', () => {
    open(forever);

    expect(pageTitle()).toBe(title);
    expect(announced()).toEqual(['Chargement…']);
  });

  it('garde son titre en panne', async () => {
    open(down);

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(pageTitle()).toBe(title);
  });

  it('un double clic sur « Réessayer » ne relit qu’une fois, et on revoit le chargement', async () => {
    const reading = vi.fn(down);
    open(reading);
    const retry = await retryButton();
    reading.mockClear().mockImplementation(forever);

    fireEvent.click(retry);
    fireEvent.click(retry);

    expect(announced()).toEqual(['Chargement…']);
    await waitFor(() => {
      expect(reading).toHaveBeenCalledOnce();
    });
  });
});
