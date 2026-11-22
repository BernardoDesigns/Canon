/**
 * Auth gate limits (plan section 7.2). Pinned here, like the model limits in
 * engine/models/config.ts, so changing one is a deliberate, reviewed edit.
 */

/** Live questions one signed-in person can ask per UTC day. */
export const QUESTIONS_PER_USER_PER_DAY = 25;

/** Requests one IP address can make to the gated API routes per minute. A second layer under the per-person cap. */
export const IP_REQUESTS_PER_MINUTE = 20;

/** How long an email sign-in link stays valid, in seconds. */
export const EMAIL_LINK_MAX_AGE_S = 10 * 60;
