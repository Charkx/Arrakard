import { z } from 'zod';

/**
 * La question « qui est en direct ? » : le nom court de l'organisation, celui que le site
 * connaît déjà. Le même format que dans la base.
 */
export const liveStatusRequest = z.strictObject({
  organization: z.string().regex(/^[a-z0-9-]{2,40}$/),
});
