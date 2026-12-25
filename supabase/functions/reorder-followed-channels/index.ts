// Changer l'ordre des chaînes Twitch suivies (ticket #89), par la chaîne commune des commandes (ADR 0023).
import { reorderFollowedChannels } from '../../../backend/src/application/index.ts';
import { reorderFollowedChannelsRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(
  edgeCommandHandler(reorderFollowedChannels, reorderFollowedChannelsRequest, Deno.env.toObject()),
);
