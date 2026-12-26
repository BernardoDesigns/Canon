import { liveUnavailable, withAuthorizedTenant } from "../../../../../auth/index.ts";
import { isMockMode } from "../../../../../engine/models/index.ts";

/**
 * GET → whether live questions can be asked now, so the demo's Ask page can say so before
 * anyone types. Counts nothing. In the read-only demo `live` is false when it only has
 * recorded answers, and a limit that is reached is a refusal, the one asking would get.
 */
export const GET = withAuthorizedTenant(async () => Response.json({ live: true }), {
  demo: async (_req, { visitor }) => {
    if (!visitor) return Response.json({ live: false });
    return isMockMode() ? liveUnavailable() : ((await visitor.refusal()) ?? Response.json({ live: true }));
  },
});
