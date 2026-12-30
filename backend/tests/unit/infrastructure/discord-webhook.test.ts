import { describe, expect, it } from 'vitest';
import { discordChannel, type DiscordChannelConfig } from '#infrastructure/discord-webhook.ts';

const WEBHOOK = 'https://discord.test/api/webhooks/42/jeton-secret';
const CONFIG: DiscordChannelConfig = {
  webhookUrlOf: (slug) => (slug === 'arrakis' ? WEBHOOK : undefined),
  siteUrl: 'https://site.test/',
};
const ANNOUNCEMENT = {
  organizationSlug: 'arrakis',
  editionId: 'e-1',
  publicationId: 'p-1',
  editionName: 'Ligue D1 #2',
};

/** Un faux Discord qui note ce qu'il reçoit et répond avec ce code. */
function answering(status: number, config = CONFIG) {
  const requests: Request[] = [];
  const channel = discordChannel(config, (input, init) => {
    requests.push(new Request(input, init));
    return Promise.resolve(new Response(null, { status }));
  });
  return { channel, requests };
}

const contentOf = async (request: Request | undefined) =>
  ((await request?.json()) as { content: string }).content;

describe('discordChannel', () => {
  it('poste un message en français puis en anglais, avec un seul lien vers la page de l’édition', async () => {
    const { channel, requests } = answering(200);

    expect(await channel.post(ANNOUNCEMENT)).toBe('sent');

    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe('POST');
    // `wait=true` : Discord ne répond « oui » qu'une fois le message enregistré.
    expect(requests[0]?.url).toBe(`${WEBHOOK}?wait=true`);
    expect(await contentOf(requests[0])).toBe(
      [
        'Les résultats de **Ligue D1 #2** sont publiés : voici ce qui a changé.',
        'The results of **Ligue D1 #2** are out: here is what changed.',
        'https://site.test/event/e-1?recap=p-1',
      ].join('\n'),
    );
  });

  it('ne poste rien pour une organisation sans webhook, comme celle d’essai', async () => {
    const { channel, requests } = answering(200);

    const result = await channel.post({ ...ANNOUNCEMENT, organizationSlug: 'arrakis-essai' });

    expect(result).toBe('not_configured');
    expect(requests).toEqual([]);
  });

  it('un nom d’édition ne peut ni mentionner tout le serveur, ni changer la mise en forme', async () => {
    const { channel, requests } = answering(200);

    await channel.post({ ...ANNOUNCEMENT, editionName: '@everyone **IH_1**' });

    const body = (await requests[0]?.json()) as { content: string; allowed_mentions: unknown };
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.content).toContain('**@everyone \\*\\*IH\\_1\\*\\***');
  });

  it('une adresse dans un nom d’édition ne devient pas un second lien', async () => {
    const { channel, requests } = answering(200);

    await channel.post({ ...ANNOUNCEMENT, editionName: 'IH https://ailleurs.test' });

    expect((await contentOf(requests[0])).match(/https:\/\//g)).toHaveLength(1);
  });

  it('échoue quand Discord refuse le message', async () => {
    const { channel } = answering(404);

    await expect(channel.post(ANNOUNCEMENT)).rejects.toThrow('Discord a répondu 404.');
  });

  it('échoue sans jamais citer l’adresse secrète du webhook quand Discord est injoignable', async () => {
    const channel = discordChannel(CONFIG, () =>
      Promise.reject(new TypeError(`error sending request for url (${WEBHOOK})`)),
    );

    const failure = await channel.post(ANNOUNCEMENT).catch((error: unknown) => error);

    expect(failure).toEqual(new Error('Discord est injoignable.'));
    expect((failure as Error).cause).toBeUndefined();
  });

  it('échoue si l’adresse du site n’est pas configurée : pas de message sans lien', async () => {
    const { channel, requests } = answering(200, { ...CONFIG, siteUrl: undefined });

    await expect(channel.post(ANNOUNCEMENT)).rejects.toThrow('Variable SITE_URL manquante.');
    expect(requests).toEqual([]);
  });
});
