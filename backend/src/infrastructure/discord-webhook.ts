import type { AnnouncementChannel } from '../application/index.ts';

/** Au-delà, Discord est tenu pour indisponible : l'admin attend la réponse. */
const TIMEOUT_MS = 5_000;

export interface DiscordChannelConfig {
  /** L'adresse du webhook de cette organisation, ou `undefined` si elle n'annonce rien. C'est un secret. */
  readonly webhookUrlOf: (organizationSlug: string) => string | undefined;
  /** L'adresse du site, pour le lien vers la page de l'édition. */
  readonly siteUrl: string | undefined;
}

/**
 * Annonce une publication dans un salon Discord, par un webhook (ADR 0046).
 * Aucune erreur ne cite l'adresse du webhook : elle suffit pour y écrire, et
 * les erreurs vont au journal.
 */
export function discordChannel(
  { webhookUrlOf, siteUrl }: DiscordChannelConfig,
  fetchFn: typeof fetch = fetch,
): AnnouncementChannel {
  return {
    async post({ organizationSlug, editionId, publicationId, editionName }) {
      const webhookUrl = webhookUrlOf(organizationSlug);
      if (!webhookUrl) return 'not_configured';
      if (!siteUrl) throw new Error('Variable SITE_URL manquante.');

      // La même adresse que `recapPath` dans le site (ADR 0080).
      const site = siteUrl.replace(/\/+$/, '');
      const recapUrl = `${site}/event/${editionId}?recap=${publicationId}`;
      // `wait=true` : Discord ne répond « oui » qu'une fois le message enregistré.
      const response = await fetchFn(`${webhookUrl}?wait=true`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: message(editionName, recapUrl),
          // Un nom d'édition comme « @everyone » ne prévient personne.
          allowed_mentions: { parse: [] },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch(() => {
        // L'erreur d'origine contient l'adresse du webhook : elle est écartée.
        throw new Error('Discord est injoignable.');
      });
      if (!response.ok) throw new Error(`Discord a répondu ${String(response.status)}.`);
      return 'sent';
    },
  };
}

function message(editionName: string, recapUrl: string): string {
  const name = `**${escapeMarkdown(editionName)}**`;
  return [
    `Les résultats de ${name} sont publiés : voici ce qui a changé.`,
    `The results of ${name} are out: here is what changed.`,
    recapUrl,
  ].join('\n');
}

/** Neutralise les signes que Discord prend pour de la mise en forme ou pour une adresse. */
const escapeMarkdown = (text: string): string => text.replace(/[\\*_~`|<>[\]:]/g, '\\$&');
