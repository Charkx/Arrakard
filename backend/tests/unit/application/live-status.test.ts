import { liveStatus } from '#application/index.ts';
import type { LiveStream } from '#domain/index.ts';
import { describe, expect, it, vi } from 'vitest';

const SHOW: LiveStream = { channel: 'deux', title: 'Finale' };

/** Une organisation « phares » qui suit deux chaînes, un faux Twitch et une horloge à la main. */
function setup(twitch: () => Promise<readonly LiveStream[]> = () => Promise.resolve([SHOW])) {
  let now = new Date('2026-12-15T21:00:00Z').getTime();
  const followed: Record<string, readonly string[]> = { phares: ['un', 'deux'] };
  const followedBy = vi.fn((slug: string) => Promise.resolve(followed[slug] ?? []));
  const liveAmong = vi.fn(twitch);
  const reportError = vi.fn();
  const ask = liveStatus({
    followedBy,
    twitch: { liveAmong },
    clock: { now: () => new Date(now) },
    reportError,
  });
  return {
    ask,
    followed,
    followedBy,
    liveAmong,
    reportError,
    wait: (seconds: number) => {
      now += seconds * 1000;
    },
  };
}

describe('savoir qui est en direct', () => {
  it('demande à Twitch toutes les chaînes suivies, et rend celles en direct', async () => {
    const { ask, liveAmong } = setup();

    expect(await ask('phares')).toEqual([SHOW]);
    expect(liveAmong.mock.calls).toEqual([[['un', 'deux']]]);
  });

  it('rend « personne » quand aucune ne diffuse', async () => {
    expect(await setup(() => Promise.resolve([])).ask('phares')).toEqual([]);
  });

  it.each([
    ['une organisation inconnue', 'inconnue'],
    ['une organisation sans chaîne suivie', 'essai'],
  ])('n’appelle pas Twitch pour %s', async (_case, slug) => {
    const { ask, liveAmong, followed } = setup();
    followed.essai = [];

    expect(await ask(slug)).toEqual([]);
    expect(liveAmong).not.toHaveBeenCalled();
  });

  it('garde la réponse soixante secondes, puis redemande', async () => {
    const { ask, liveAmong, wait } = setup();
    await ask('phares');

    wait(59);
    await ask('phares');
    expect(liveAmong).toHaveBeenCalledTimes(1);

    wait(1);
    await ask('phares');
    expect(liveAmong).toHaveBeenCalledTimes(2);
  });

  it('garde une réponse par organisation', async () => {
    const { ask, followed } = setup();
    followed.essai = ['trois'];

    expect(await ask('phares')).toEqual([SHOW]);
    expect(await ask('essai')).toEqual([]);
  });

  it('ne fait qu’un appel pour plusieurs demandes en même temps', async () => {
    const { ask, followedBy, liveAmong } = setup();

    const answers = await Promise.all([ask('phares'), ask('phares'), ask('phares')]);

    expect(answers).toEqual([[SHOW], [SHOW], [SHOW]]);
    expect(followedBy).toHaveBeenCalledTimes(1);
    expect(liveAmong).toHaveBeenCalledTimes(1);
  });

  it('montre une première chaîne suivie dès qu’elle existe : une liste vide n’est pas gardée', async () => {
    const { ask, followed } = setup();
    expect(await ask('essai')).toEqual([]);

    followed.essai = ['deux'];

    expect(await ask('essai')).toEqual([SHOW]);
  });

  it('un échec de Twitch rend « inconnu », gardé trente secondes, et n’est signalé qu’une fois', async () => {
    const failure = new Error('Twitch a répondu 503.');
    const twitch = vi.fn<() => Promise<readonly LiveStream[]>>().mockRejectedValueOnce(failure);
    twitch.mockResolvedValue([SHOW]);
    const { ask, reportError, wait } = setup(twitch);

    expect(await ask('phares')).toBe('unknown');
    wait(29);
    expect(await ask('phares')).toBe('unknown');
    expect(twitch).toHaveBeenCalledTimes(1);
    expect(reportError.mock.calls).toEqual([['liveStatus', failure]]);

    wait(1);
    expect(await ask('phares')).toEqual([SHOW]);
  });

  it('une base sans la liste des chaînes rend « inconnu », sans appeler Twitch', async () => {
    const { ask, followedBy, liveAmong, reportError } = setup();
    followedBy.mockRejectedValue(new Error('relation "followed_channels" does not exist'));

    expect(await ask('phares')).toBe('unknown');
    expect(liveAmong).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledTimes(1);

    // Cet échec n'est pas gardé : la demande suivante relit la base.
    followedBy.mockResolvedValue(['deux']);
    expect(await ask('phares')).toEqual([SHOW]);
  });
});
