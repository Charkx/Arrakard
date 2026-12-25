import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, SignedInUser } from '#src/data/auth-source.ts';
import { NOBODY, openSite, REFUSED } from '#support/render.tsx';
import { press } from '#support/press.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ADMIN: SignedInUser = { accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false };

const authAs = (user: SignedInUser): AuthSource => ({
  ...NOBODY,
  currentUser: () => Promise.resolve(user),
});

/** Une source admin en mémoire, qui suit ces chaînes et exécute les commandes ; null : table absente. */
function serving(channels: readonly string[] | null = ['un', 'deux', 'trois']) {
  let followed = channels;
  return {
    ...REFUSED,
    followedChannels: vi.fn(() => Promise.resolve(followed)),
    followChannel: vi.fn((channel: string) => {
      followed = [...(followed ?? []), channel];
      return Promise.resolve();
    }),
    unfollowChannel: vi.fn((login: string) => {
      followed = (followed ?? []).filter((other) => other !== login);
      return Promise.resolve();
    }),
    reorderFollowedChannels: vi.fn((_before: readonly string[], after: readonly string[]) => {
      followed = after;
      return Promise.resolve();
    }),
  } satisfies AdminSource;
}

const open = (admin: AdminSource) => openSite('/admin/channels', { auth: authAs(ADMIN), admin });

const list = () => screen.findByRole('list', { name: 'Chaînes suivies' });
const button = (name: string) => screen.getByRole('button', { name });

/** Les chaînes affichées, dans l'ordre. */
const shown = async () =>
  within(await list())
    .getAllByRole('link')
    .map((link) => link.textContent);

async function add(channel: string) {
  fireEvent.change(await screen.findByLabelText('Nom ou adresse de la chaîne'), {
    target: { value: channel },
  });
  press(button('Suivre la chaîne'));
}

describe('la page des chaînes suivies', () => {
  it('montre les chaînes dans l’ordre, chacune avec son lien sur Twitch', async () => {
    open(serving());

    expect(await shown()).toEqual(['un', 'deux', 'trois']);
    expect(screen.getByRole('link', { name: 'deux' }).getAttribute('href')).toBe(
      'https://www.twitch.tv/deux',
    );
  });

  it('s’ouvre depuis l’espace admin', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: {
        ...serving(),
        editions: () => Promise.resolve([]),
        activeSeason: () => Promise.resolve(null),
        latestRules: () => Promise.resolve({ rules: 'v1' as const, formulaNumber: 0 }),
      },
    });

    fireEvent.click(await screen.findByRole('link', { name: 'Chaînes Twitch →' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin/channels');
  });

  it('renvoie un simple membre vers la connexion', async () => {
    openSite('/admin/channels', {
      auth: authAs({ ...ADMIN, role: 'member' }),
      admin: serving(),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
  });

  it('dit que les chaînes n’ont pas pu être chargées', async () => {
    open(REFUSED);

    expect(await screen.findByText('Impossible de charger les chaînes.')).toBeTruthy();
  });

  it('dit qu’aucune chaîne n’est suivie, et permet d’en ajouter une', async () => {
    open(serving([]));

    expect(await screen.findByText('Aucune chaîne suivie pour l’instant.')).toBeTruthy();
    await add('un');
    expect(await shown()).toEqual(['un']);
  });

  it('tant que la base n’a pas la table, le dit et ne propose aucun ajout', async () => {
    open(serving(null));

    expect(await screen.findByText(/pas encore disponible/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Suivre la chaîne' })).toBeNull();
  });
});

describe('suivre une chaîne', () => {
  it('l’envoie telle qu’écrite, vide le champ, relit la liste et l’annonce', async () => {
    const admin = serving();
    open(admin);

    await add('quatre');

    expect(admin.followChannel).toHaveBeenCalledWith('quatre');
    await waitFor(async () => {
      expect(await shown()).toEqual(['un', 'deux', 'trois', 'quatre']);
    });
    expect(screen.getByLabelText<HTMLInputElement>('Nom ou adresse de la chaîne').value).toBe('');
    expect(screen.getByText('La chaîne est suivie.')).toBeTruthy();
  });

  it('dit pourquoi le serveur a refusé, et garde ce que l’admin a écrit', async () => {
    const admin = serving();
    admin.followChannel.mockRejectedValue(
      new CommandFailed('Twitch ne connaît pas la chaîne « personne ».', 'not_found'),
    );
    open(admin);

    await add('personne');

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Le serveur a refusé : Twitch ne connaît pas la chaîne « personne ».',
    );
    expect(screen.getByLabelText<HTMLInputElement>('Nom ou adresse de la chaîne').value).toBe(
      'personne',
    );
    expect(await shown()).toEqual(['un', 'deux', 'trois']);
  });

  it('relit la liste quand un autre admin vient d’ajouter la même chaîne', async () => {
    const admin = serving();
    admin.followedChannels.mockResolvedValueOnce(['un']);
    admin.followChannel.mockRejectedValue(
      new CommandFailed('La chaîne « deux » est déjà suivie.', 'already_done'),
    );
    open(admin);

    await add('deux');

    expect((await screen.findByRole('alert')).textContent).toContain('déjà suivie');
    await waitFor(async () => {
      expect(await shown()).toEqual(['un', 'deux', 'trois']);
    });
  });
});

describe('changer l’ordre des chaînes', () => {
  it('envoie la liste lue et la nouvelle, et garde le clavier sur le bouton', async () => {
    const admin = serving();
    open(admin);
    await list();

    press(button('Monter deux'));

    expect(admin.reorderFollowedChannels).toHaveBeenCalledWith(
      ['un', 'deux', 'trois'],
      ['deux', 'un', 'trois'],
    );
    await waitFor(async () => {
      expect(await shown()).toEqual(['deux', 'un', 'trois']);
    });
    expect(document.activeElement).toBe(button('Monter deux'));
    expect(screen.getByText('deux est maintenant en position 1.')).toBeTruthy();
  });

  it('descend une chaîne', async () => {
    const admin = serving();
    open(admin);
    await list();

    press(button('Descendre deux'));

    await waitFor(async () => {
      expect(await shown()).toEqual(['un', 'trois', 'deux']);
    });
  });

  it('la première ne monte pas, la dernière ne descend pas', async () => {
    const admin = serving();
    open(admin);
    await list();

    press(button('Monter un'));
    press(button('Descendre trois'));

    expect(button('Monter un').getAttribute('aria-disabled')).toBe('true');
    expect(button('Descendre trois').getAttribute('aria-disabled')).toBe('true');
    expect(admin.reorderFollowedChannels).not.toHaveBeenCalled();
  });

  it('attend la liste relue avant un second changement', async () => {
    const admin = serving();
    open(admin);
    await list();
    let reread: (channels: readonly string[]) => void = () => undefined;
    admin.followedChannels.mockReturnValueOnce(
      new Promise((resolve) => {
        reread = resolve;
      }),
    );
    press(button('Monter trois'));
    await waitFor(() => {
      expect(admin.followedChannels).toHaveBeenCalledTimes(2);
    });

    press(button('Monter trois'));
    expect(admin.reorderFollowedChannels).toHaveBeenCalledOnce();

    reread(['un', 'trois', 'deux']);
    await waitFor(async () => {
      expect(await shown()).toEqual(['un', 'trois', 'deux']);
    });
    press(button('Monter trois'));
    expect(admin.reorderFollowedChannels).toHaveBeenLastCalledWith(
      ['un', 'trois', 'deux'],
      ['trois', 'un', 'deux'],
    );
  });

  it('si la liste a changé entre-temps, la relit et le dit', async () => {
    const admin = serving(['deux', 'un']);
    admin.followedChannels.mockResolvedValueOnce(['un', 'deux']);
    admin.reorderFollowedChannels.mockRejectedValueOnce(
      new CommandFailed('La liste des chaînes a changé entre-temps.', 'stale_version'),
    );
    open(admin);
    await list();

    press(button('Monter deux'));

    await waitFor(async () => {
      expect(await shown()).toEqual(['deux', 'un']);
    });
    expect(screen.getByText(/Un autre admin a modifié la liste/)).toBeTruthy();
  });
});

describe('ne plus suivre une chaîne', () => {
  it('la retire, le dit, et rend le clavier à la liste', async () => {
    const admin = serving();
    open(admin);
    await list();

    press(button('Retirer deux'));

    expect(admin.unfollowChannel).toHaveBeenCalledWith('deux');
    await waitFor(async () => {
      expect(await shown()).toEqual(['un', 'trois']);
    });
    expect(screen.getByText('deux n’est plus suivie.')).toBeTruthy();
    expect(document.activeElement?.textContent).toBe('Chaînes suivies');
  });

  it('relit la liste quand un autre admin vient de retirer la même chaîne', async () => {
    const admin = serving(['un']);
    admin.followedChannels.mockResolvedValueOnce(['un', 'deux']);
    admin.unfollowChannel.mockRejectedValue(
      new CommandFailed('La chaîne « deux » n’est plus suivie.', 'already_done'),
    );
    open(admin);
    await list();

    press(button('Retirer deux'));

    expect((await screen.findByRole('alert')).textContent).toContain('n’est plus suivie');
    await waitFor(async () => {
      expect(await shown()).toEqual(['un']);
    });
  });

  it('dit pourquoi le serveur a refusé', async () => {
    const admin = serving();
    admin.unfollowChannel.mockRejectedValue(new CommandFailed('Function not found'));
    open(admin);
    await list();

    press(button('Retirer deux'));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Le serveur a refusé : Function not found',
    );
    expect(await shown()).toEqual(['un', 'deux', 'trois']);
  });
});
