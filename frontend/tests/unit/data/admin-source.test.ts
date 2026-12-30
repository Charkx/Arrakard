import { describe, expect, it, vi } from 'vitest';
import { CommandFailed, lazyAdminSource } from '#src/data/admin-source.ts';
import { blankMatch } from '#src/features/admin/match-entry.ts';

describe('lazyAdminSource', () => {
  it('ne charge la source qu’au premier usage, et une seule fois', async () => {
    const load = vi.fn(() =>
      Promise.resolve({
        editions: () => Promise.resolve([]),
        draftMatches: () => Promise.resolve([]),
        editionMatches: () => Promise.resolve([]),
        registrations: () => Promise.resolve(null),
        removeRegistration: () => Promise.resolve(),
        correctMatch: () => Promise.resolve({ eventMvpRemoved: false }),
        correctSeries: () => Promise.resolve(),
        deleteMatch: () => Promise.resolve({ eventMvpRemoved: true }),
        changeEventMvp: () => Promise.resolve(),
        lastEditionChange: () => Promise.resolve(null),
        latestRules: () => Promise.resolve({ rules: 'e1_e2' as const, formulaNumber: 1 }),
        activeSeason: () => Promise.resolve({ id: 's-3', name: 'Saison 3' }),
        openSeason: () => Promise.resolve(),
        closeSeason: () => Promise.resolve(),
        rosters: () => Promise.resolve({ teams: [], archivedTeams: [], players: [] }),
        createTeam: () => Promise.resolve(),
        transferPlayer: () => Promise.resolve(),
        changeTeamColor: () => Promise.resolve(),
        changeTeamLogo: () => Promise.resolve(),
        changeTeamDivisions: () => Promise.resolve(),
        archiveTeam: () => Promise.resolve(),
        renameTeam: () => Promise.resolve(),
        restoreTeam: () => Promise.resolve(),
        profiles: () => Promise.resolve([]),
        mergePlayers: () => Promise.resolve(),
        linkDiscordAccount: () => Promise.resolve(),
        renamePlayer: () => Promise.resolve(),
        editionForm: () =>
          Promise.resolve({
            edition: null,
            seasons: [],
            players: [],
            knowsStartTime: true,
            knowsSeries: true,
          }),
        createEdition: () => Promise.resolve('e-new'),
        updateEdition: () => Promise.resolve(),
        archiveEdition: () => Promise.resolve(),
        closeEdition: () => Promise.resolve(),
        recordMatch: () => Promise.resolve(2),
        scheduledMatches: () => Promise.resolve(null),
        scheduleMatch: () => Promise.resolve(),
        correctScheduledMatch: () => Promise.resolve(),
        ruleScheduledMatch: () => Promise.resolve(),
        deleteScheduledMatch: () => Promise.resolve(),
        importDirectory: () => Promise.resolve({ players: [], teams: [] }),
        importedIn: () => Promise.resolve(null),
        publicationPreview: () =>
          Promise.resolve({
            version: 3,
            winnerTeam: null,
            eventMvpNickname: null,
            editionPlayers: [],
            players: [],
          }),
        publishEdition: () =>
          Promise.resolve({ publicationId: 'pub-1', announcement: 'sent' as const }),
        simulateRules: () =>
          Promise.resolve({
            previousRules: 'v1' as const,
            betweenSeasons: true,
            shifts: [],
            unlisted: 0,
          }),
        publishPatchNote: () => Promise.resolve(),
        followedChannels: () => Promise.resolve(['un']),
        followChannel: () => Promise.resolve(),
        unfollowChannel: () => Promise.resolve(),
        reorderFollowedChannels: () => Promise.resolve(),
        importEdition: () =>
          Promise.resolve({ matches: 3, createdPlayers: 0, createdTeams: 0, transfers: 0 }),
      }),
    );
    const admin = lazyAdminSource(load);

    expect(load).not.toHaveBeenCalled();
    expect(await admin.editions()).toEqual([]);
    expect(await admin.draftMatches('e-1')).toEqual([]);
    expect(await admin.editionMatches('e-1')).toEqual([]);
    expect(await admin.registrations('e-1')).toBeNull();
    expect(await admin.scheduledMatches('e-1')).toBeNull();
    const scheduled = {
      matchday: 3,
      teamIds: ['t-1', 't-2'] as const,
      date: '2026-12-18',
      time: '21:00',
    };
    await admin.scheduleMatch('e-1', 2, scheduled);
    await admin.correctScheduledMatch('e-1', 3, 'sm-1', scheduled);
    await admin.ruleScheduledMatch('e-1', 4, 'sm-1', { kind: 'cancelled' });
    await admin.deleteScheduledMatch('e-1', 5, 'sm-1');
    await admin.removeRegistration('e-1', 'r-1');
    expect(await admin.correctMatch('e-1', 2, 'm-1', blankMatch())).toEqual({
      eventMvpRemoved: false,
    });
    expect(await admin.deleteMatch('e-1', 2, 'm-1')).toEqual({ eventMvpRemoved: true });
    await admin.changeEventMvp('e-1', 2, null);
    expect((await admin.latestRules()).rules).toBe('e1_e2');
    expect(await admin.activeSeason()).toEqual({ id: 's-3', name: 'Saison 3' });
    await admin.openSeason('Saison 4', 2027);
    await admin.closeSeason('s-3');
    expect(await admin.rosters()).toEqual({ teams: [], archivedTeams: [], players: [] });
    await admin.createTeam('ARK', 'Arrakis', ['div1']);
    await admin.transferPlayer('p-1', null);
    await admin.changeTeamDivisions('t-1', ['div2']);
    await admin.archiveTeam('t-1');
    await admin.renameTeam('t-1', 'NOV', 'Nova');
    await admin.restoreTeam('t-1');
    expect(await admin.profiles()).toEqual([]);
    await admin.mergePlayers('p-1', 'p-2');
    await admin.linkDiscordAccount('p-1', null);
    await admin.renamePlayer('p-1', 'Mistral', false);
    expect((await admin.editionForm(null)).edition).toBeNull();
    expect(
      await admin.createEdition({
        name: 'IH',
        type: 'inhouse',
        date: '2026-11-23',
        seasonId: null,
        prestige: 'normal',
        location: null,
        url: null,
        subtitle: null,
        description: null,
        bannerPattern: null,
        streamed: false,
        capacity: null,
        arrakisWon: null,
        participantIds: [],
      }),
    ).toBe('e-new');
    await admin.updateEdition('e-1', 1, {
      name: 'IH',
      type: 'inhouse',
      date: '2026-11-23',
      seasonId: null,
      prestige: 'normal',
      location: null,
      url: null,
      subtitle: null,
      description: null,
      bannerPattern: null,
      streamed: false,
      capacity: null,
      arrakisWon: null,
      participantIds: [],
    });
    await admin.closeEdition('e-1', 2);
    expect(await admin.recordMatch('e-1', 2, blankMatch())).toBe(2);
    expect((await admin.importDirectory()).players).toEqual([]);
    expect(await admin.importedIn([])).toBeNull();
    expect(
      (await admin.importEdition('e-1', 1, [], { names: {}, unknownTeams: {}, transfers: {} }))
        .matches,
    ).toBe(3);
    expect((await admin.publicationPreview('e-1')).version).toBe(3);
    expect((await admin.publishEdition('e-1', 3, null)).publicationId).toBe('pub-1');
    expect((await admin.simulateRules('e1_e2')).previousRules).toBe('v1');
    await admin.publishPatchNote('e1_e2', {
      title: 'Titre',
      reason: 'Raison',
      changeBefore: 'Avant',
      changeAfter: 'Après',
    });
    expect(await admin.followedChannels()).toEqual(['un']);
    await admin.followChannel('deux');
    await admin.unfollowChannel('un');
    await admin.reorderFollowedChannels(['un', 'deux'], ['deux', 'un']);
    await admin.archiveEdition('e-1', 3);
    expect(load).toHaveBeenCalledOnce();
  });
});

describe('CommandFailed', () => {
  it('reconnaît une version périmée à la raison que le serveur donne', () => {
    expect(new CommandFailed('L’édition a changé.', 'stale_version').staleVersion).toBe(true);
    expect(new CommandFailed('Un nom déjà pris.', 'conflict').staleVersion).toBe(false);
    expect(new CommandFailed('Erreur 500').staleVersion).toBe(false);
  });
});
