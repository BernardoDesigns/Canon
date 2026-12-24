import { withAuthorizedTenant } from "../../../../../auth/index.ts";
import { getSetup, ownFolder } from "../../../../../engine/setup-state.ts";
import { addSamples } from "../../../../../engine/setup.ts";
import { apiError } from "../../../../../lib/kb/http.ts";

/** POST → the sample documents are in the signed-in person's own company, with what the model once found in them. Calls no model. One that has documents stays as it is. */
export const POST = withAuthorizedTenant(async (_req, { user }) => {
  const dir = ownFolder(user.email);
  if ((await addSamples(dir)) === "busy") return apiError(409, "busy", "Canon is still reading your documents. Add more when it is done.");
  return Response.json(await getSetup(dir));
}, { documents: true });
