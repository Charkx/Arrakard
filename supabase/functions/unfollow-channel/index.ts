// Ne plus suivre une chaîne Twitch (ticket #89), par la chaîne commune des commandes (ADR 0023).
import { unfollowChannel } from '../../../backend/src/application/index.ts';
import { unfollowChannelRequest } from '../../../backend/src/contracts/index.ts';
import { edgeCommandHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeCommandHandler(unfollowChannel, unfollowChannelRequest, Deno.env.toObject()));
