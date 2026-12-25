// Suivre une chaîne Twitch (ticket #89), après avoir demandé à Twitch si elle existe (ADR 0059).
import { edgeFollowChannelHandler } from '../../../backend/src/infrastructure/index.ts';

Deno.serve(edgeFollowChannelHandler(Deno.env.toObject()));
