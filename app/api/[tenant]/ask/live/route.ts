import { withAuthorizedTenant } from "../../../../../auth/index.ts";

/**
 * GET → whether live questions can be asked now, so the demo's Ask page can say so before
 * anyone types. Counts nothing. In the read-only demo `live` is false when it only has
 * recorded answers, and a limit that is reached is a refusal, the one asking would get.
 */
export const GET = withAuthorizedTenant(async () => Response.json({ live: true }), {
  demo: async (_req, { visitor }) => (await visitor?.refusal()) ?? Response.json({ live: Boolean(visitor) }),
});
