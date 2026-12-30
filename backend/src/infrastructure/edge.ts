import {
  changeMyPhoto,
  changeTeamLogoAndPurge,
  followChannel,
  linkDiscordAccountAndPurge,
  liveStatus,
  publishAndAnnounce,
  readPublicationPreview,
  readRulesSimulation,
  syncDiscordRoleAndPhoto,
  type Command,
  type PhotoServices,
} from '../application/index.ts';
import {
  changePhotoRequest,
  changeTeamLogoRequest,
  followChannelRequest,
  linkDiscordAccountRequest,
  publishEditionRequest,
  readPublicationPreviewRequest,
  readRulesSimulationRequest,
  syncDiscordRoleRequest,
} from '../contracts/index.ts';
import postgres from 'postgres';
import { postgresUnitOfWork, systemClock } from './commands.ts';
import { discordGateway } from './discord.ts';
import { discordChannel } from './discord-webhook.ts';
import { commandHandler, requestHandler, type CommandContract } from './http.ts';
import { liveStatusHandler, withinDatabaseLimit } from './live-status.ts';
import { discordPhotos, storedPhotos } from './photos.ts';
import { readFollowedChannels } from './read.ts';
import type { StorageAccess } from './storage.ts';
import { supabaseAuthenticator } from './supabase-auth.ts';
import { storedTeamLogos } from './team-logos.ts';
import { twitchChannels, twitchStreams, type TwitchKey } from './twitch.ts';

/** Les variables d'une Edge Function dont une commande a besoin. */
type Env = Readonly<Record<string, string | undefined>>;

function required(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Variable ${name} manquante.`);
  return value;
}

/**
 * Le gestionnaire HTTP d'une commande, branché sur la base et sur Supabase
 * Auth, d'après les variables de l'Edge Function. En local, `COMMAND_DB_URL`
 * remplace `SUPABASE_DB_URL`, dont le nom d'hôte ne se résout pas sous Deno
 * (`supabase/config.toml`).
 */
function database(env: Env) {
  return postgres(env.COMMAND_DB_URL ?? required(env, 'SUPABASE_DB_URL'));
}

function authenticator(env: Env) {
  return supabaseAuthenticator(required(env, 'SUPABASE_URL'), required(env, 'SUPABASE_ANON_KEY'));
}

export function edgeCommandHandler<Input, Outcome>(
  command: Command<Input, Outcome>,
  contract: CommandContract<Input>,
  env: Env,
): (request: Request) => Promise<Response> {
  return commandHandler(
    command,
    contract,
    { unitOfWork: postgresUnitOfWork(database(env)), clock: systemClock },
    authenticator(env),
  );
}

const twitchKey = (env: Env): TwitchKey => ({
  clientId: env.TWITCH_CLIENT_ID,
  clientSecret: env.TWITCH_CLIENT_SECRET,
});

/** Écrit une erreur au journal de l'Edge Function. */
const reportError = (context: string, error: unknown): void => {
  console.error(context, error);
};

/** Le gestionnaire HTTP de « suivre une chaîne », qui demande à Twitch si elle existe (ADR 0059). */
export function edgeFollowChannelHandler(env: Env): (request: Request) => Promise<Response> {
  const channels = twitchChannels(twitchKey(env));
  return edgeCommandHandler(followChannel(channels), followChannelRequest, env);
}

/** Le gestionnaire HTTP de « qui est en direct ? », sans connexion (ADR 0059). */
export function edgeLiveStatusHandler(env: Env): (request: Request) => Promise<Response> {
  const db = database(env);
  return liveStatusHandler(
    liveStatus({
      followedBy: (slug) => withinDatabaseLimit(readFollowedChannels(db, slug)),
      twitch: twitchStreams(twitchKey(env)),
      clock: systemClock,
      reportError,
    }),
  );
}

const storageAccess = (env: Env): StorageAccess => ({
  supabaseUrl: required(env, 'SUPABASE_URL'),
  // Sans elle, seule l'image échoue : on se connecte quand même.
  serviceKey: env.SUPABASE_SERVICE_ROLE_KEY,
});

/** Ce qu'il faut pour copier et supprimer les photos (ADR 0075). */
const photoServices = (env: Env): PhotoServices => ({
  unitOfWork: postgresUnitOfWork(database(env)),
  clock: systemClock,
  source: discordPhotos(),
  files: storedPhotos(storageAccess(env)),
  reportError,
});

/** Le gestionnaire HTTP de la connexion : le rôle Discord (ADR 0030), puis la photo (ADR 0075). */
export function edgeSyncDiscordRoleHandler(env: Env): (request: Request) => Promise<Response> {
  const services = { ...photoServices(env), discord: discordGateway() };
  return requestHandler(
    'syncDiscordRole',
    syncDiscordRoleRequest,
    authenticator(env),
    (userId, body) => syncDiscordRoleAndPhoto(services, userId, body),
  );
}

/** Le gestionnaire HTTP de « retirer ou remettre sa photo » (ADR 0075). */
export function edgeChangePhotoHandler(env: Env): (request: Request) => Promise<Response> {
  const services = photoServices(env);
  return requestHandler(
    'changePhoto',
    changePhotoRequest,
    authenticator(env),
    (userId, { organizationId, ...input }) =>
      changeMyPhoto(services, { userId, organizationId }, input),
  );
}

/** Le gestionnaire HTTP de « changer le logo d'une équipe » (ADR 0079). */
export function edgeChangeTeamLogoHandler(env: Env): (request: Request) => Promise<Response> {
  const services = {
    unitOfWork: postgresUnitOfWork(database(env)),
    clock: systemClock,
    files: storedTeamLogos(storageAccess(env)),
    reportError,
  };
  return requestHandler(
    'changeTeamLogo',
    changeTeamLogoRequest,
    authenticator(env),
    (userId, { organizationId, ...input }) =>
      changeTeamLogoAndPurge(services, { userId, organizationId }, input),
  );
}

/** Le gestionnaire HTTP du lien Discord, qui supprime la photo d'un compte sans carte (ADR 0075). */
export function edgeLinkDiscordAccountHandler(env: Env): (request: Request) => Promise<Response> {
  const services = photoServices(env);
  return requestHandler(
    'linkDiscordAccount',
    linkDiscordAccountRequest,
    authenticator(env),
    (userId, { organizationId, ...input }) =>
      linkDiscordAccountAndPurge(services, { userId, organizationId }, input),
  );
}

/**
 * Le webhook Discord d'une organisation : `DISCORD_WEBHOOK_URL_ARRAKIS` pour
 * `arrakis`. Sans cette variable, elle publie sans annoncer : l'organisation
 * d'essai n'en a pas (ADR 0046).
 */
export const webhookVariable = (organizationSlug: string): string =>
  `DISCORD_WEBHOOK_URL_${organizationSlug.toUpperCase().replaceAll('-', '_')}`;

/** Le gestionnaire HTTP de la publication, qui l'annonce ensuite sur Discord (ADR 0046). */
export function edgePublishEditionHandler(env: Env): (request: Request) => Promise<Response> {
  const services = {
    unitOfWork: postgresUnitOfWork(database(env)),
    clock: systemClock,
    channel: discordChannel({
      webhookUrlOf: (slug) => env[webhookVariable(slug)],
      siteUrl: env.SITE_URL,
    }),
    reportError,
  };
  return requestHandler(
    'publishEdition',
    publishEditionRequest,
    authenticator(env),
    (userId, { organizationId, ...input }) =>
      publishAndAnnounce(services, { userId, organizationId }, input),
  );
}

/** Le gestionnaire HTTP de l'aperçu d'une publication : une lecture d'admin, sans journal (ADR 0042). */
export function edgePreviewPublicationHandler(env: Env): (request: Request) => Promise<Response> {
  const services = { unitOfWork: postgresUnitOfWork(database(env)) };
  return requestHandler(
    'readPublicationPreview',
    readPublicationPreviewRequest,
    authenticator(env),
    (userId, { organizationId, editionId }) =>
      readPublicationPreview(services, { userId, organizationId }, { editionId }),
  );
}

/** Le gestionnaire HTTP de la simulation d'une formule : une lecture d'admin, sans journal (ADR 0042). */
export function edgeSimulateRulesHandler(env: Env): (request: Request) => Promise<Response> {
  const services = { unitOfWork: postgresUnitOfWork(database(env)) };
  return requestHandler(
    'readRulesSimulation',
    readRulesSimulationRequest,
    authenticator(env),
    (userId, { organizationId, rules }) =>
      readRulesSimulation(services, { userId, organizationId }, { rules }),
  );
}
