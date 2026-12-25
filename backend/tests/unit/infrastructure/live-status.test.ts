import type { LiveStatus } from '#application/index.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { liveStatusHandler, withinDatabaseLimit } from '#infrastructure/live-status.ts';

const URL_OF_ARRAKIS = 'http://localhost/live-status?organization=arrakis';

function setup(answer: LiveStatus = []) {
  const ask = vi.fn(() => Promise.resolve(answer));
  return { ask, handle: liveStatusHandler(ask) };
}

describe('la fonction live-status', () => {
  it('répond à un visiteur sans connexion, depuis un autre site', async () => {
    const { ask, handle } = setup([{ channel: 'phares_tv', title: 'Finale' }]);

    const response = await handle(new Request(URL_OF_ARRAKIS));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ live: [{ channel: 'phares_tv', title: 'Finale' }] });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(ask.mock.calls).toEqual([['arrakis']]);
  });

  it('dit « personne » par une liste vide', async () => {
    const response = await setup([]).handle(new Request(URL_OF_ARRAKIS));

    expect(await response.json()).toEqual({ live: [] });
  });

  it('répond 503 sans détail quand on ne sait pas', async () => {
    const response = await setup('unknown').handle(new Request(URL_OF_ARRAKIS));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'twitch_unavailable' });
  });

  it('accepte la question préalable du navigateur (CORS)', async () => {
    const { ask, handle } = setup();

    const response = await handle(new Request(URL_OF_ARRAKIS, { method: 'OPTIONS' }));

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(ask).not.toHaveBeenCalled();
  });

  it.each(['POST', 'PUT', 'DELETE'])('refuse %s sans lire le corps envoyé', async (method) => {
    const { ask, handle } = setup();
    const request = new Request(URL_OF_ARRAKIS, { method, body: 'x'.repeat(1_000_000) });

    const response = await handle(request);

    expect(response.status).toBe(405);
    expect(request.bodyUsed).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });

  it.each([
    ['sans organisation', ''],
    ['avec un nom vide', '?organization='],
    ['avec un nom trop long', `?organization=${'a'.repeat(41)}`],
    ['avec d’autres signes', '?organization=arrakis%27%3B--'],
  ])('refuse une demande %s, sans rien chercher', async (_case, search) => {
    const { ask, handle } = setup();

    const response = await handle(new Request(`http://localhost/live-status${search}`));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalid_input' });
    expect(ask).not.toHaveBeenCalled();
  });
});

describe('la limite de temps de la base', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('abandonne une lecture sans réponse après une seconde et demie', async () => {
    vi.useFakeTimers();
    const reading = withinDatabaseLimit(new Promise<never>(() => undefined));
    const failure = expect(reading).rejects.toThrow('la base ne répond pas');

    await vi.advanceTimersByTimeAsync(1_499);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    await failure;
  });

  it('rend la réponse ou l’échec de la base, sans laisser de minuterie', async () => {
    vi.useFakeTimers();

    expect(await withinDatabaseLimit(Promise.resolve(['un']))).toEqual(['un']);
    await expect(withinDatabaseLimit(Promise.reject(new Error('Non')))).rejects.toThrow('Non');
    expect(vi.getTimerCount()).toBe(0);
  });
});
