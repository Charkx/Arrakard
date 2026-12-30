import { describe, expect, it } from 'vitest';
import {
  publishAndAnnounce,
  type Announcement,
  type AnnouncementChannel,
  type PostResult,
} from '#application/index.ts';
import type { CommandHarness } from './command-harness.ts';
import { LEAGUE_ID } from './fixture.ts';

/** Un faux Discord : il note chaque annonce, puis répond comme `respond` le dit. */
function fakeChannel(respond: () => Promise<PostResult>) {
  const received: Announcement[] = [];
  const channel: AnnouncementChannel = {
    post(announcement) {
      received.push(announcement);
      return respond();
    },
  };
  return { channel, received };
}

/**
 * Publier puis annoncer (ADR 0046), contre chaque implémentation des ports : la
 * même suite, en mémoire et sur Postgres.
 */
export function describePublishAndAnnounceContract(
  name: string,
  harness: () => CommandHarness,
): void {
  describe(`publier et annoncer : ${name}`, () => {
    /** Une édition avec un brouillon, prête à être publiée par son admin. */
    const setup = async (respond: () => Promise<PostResult>) => {
      const h = harness();
      const { organizationId, adminId } = await h.seed();
      const draftId = await h.addDraftMatch(organizationId, LEAGUE_ID);
      const { channel, received } = fakeChannel(respond);
      const publish = (userId = adminId) =>
        publishAndAnnounce(
          { ...h.services, channel, reportError: () => undefined },
          { userId, organizationId },
          { editionId: LEAGUE_ID, version: 1 },
        );
      return { ...h, organizationId, draftId, received, publish };
    };

    it('annonce la publication une fois faite, avec le nom de l’édition', async () => {
      const seen: (readonly string[])[] = [];
      const h = await setup(async () => {
        seen.push(await h.publishedMatchIds(h.organizationId));
        return 'sent';
      });

      const outcome = await h.publish();

      const edition = await h.editionRecord(h.organizationId, LEAGUE_ID);
      expect(outcome.announcement).toBe('sent');
      expect(h.received).toMatchObject([
        {
          editionId: LEAGUE_ID,
          publicationId: outcome.publicationId,
          editionName: edition?.name,
        },
      ]);
      // Quand le message part, le match est déjà public.
      expect(seen[0]).toContain(h.draftId);
    });

    it('Discord indisponible : la publication reste faite, et l’échec est au journal', async () => {
      const h = await setup(() => Promise.reject(new Error('Discord a répondu 500.')));

      const outcome = await h.publish();

      expect(outcome.announcement).toBe('failed');
      expect(await h.publishedMatchIds(h.organizationId)).toContain(h.draftId);
      const log = await h.commandLog(h.organizationId);
      expect(log.find((entry) => entry.command === 'announcePublication')).toMatchObject({
        input: { publicationId: outcome.publicationId },
        outcome: { announcement: 'failed', reason: 'Error: Discord a répondu 500.' },
      });
    });

    it('une organisation sans salon configuré publie sans annoncer, et le journal n’en dit rien', async () => {
      const h = await setup(() => Promise.resolve('not_configured'));

      expect((await h.publish()).announcement).toBe('not_configured');

      const log = await h.commandLog(h.organizationId);
      expect(log.map((entry) => entry.command)).toEqual(['publishEdition']);
    });

    it('un journal en panne après l’envoi ne fait pas passer l’annonce pour ratée, et laisse une trace', async () => {
      const reported: unknown[] = [];
      const h = harness();
      const { organizationId, adminId } = await h.seed();
      await h.addDraftMatch(organizationId, LEAGUE_ID);
      const { unitOfWork, clock } = h.services;
      let down = false;
      const { channel } = fakeChannel(() => {
        down = true;
        return Promise.resolve('sent');
      });

      const outcome = await publishAndAnnounce(
        {
          clock,
          channel,
          reportError: (_context, error) => reported.push(error),
          unitOfWork: {
            run: (id, work) =>
              down ? Promise.reject(new Error('Base injoignable.')) : unitOfWork.run(id, work),
          },
        },
        { userId: adminId, organizationId },
        { editionId: LEAGUE_ID, version: 1 },
      );

      expect(outcome.announcement).toBe('sent');
      expect(reported).toEqual([new Error('Base injoignable.')]);
    });

    it('une publication refusée n’annonce rien', async () => {
      const h = await setup(() => Promise.resolve('sent'));

      await expect(h.publish('00000000-0000-4000-8000-00000000beef')).rejects.toMatchObject({
        reason: 'forbidden',
      });

      expect(h.received).toEqual([]);
    });
  });
}
