/**
 * The one question the app puts to Auth.js's own session from the browser (docs/specs/s4b-3-leaving.md). It is not Canon's
 * data, so it is not the KbClient's, and it takes nothing from the server's own code.
 */

/**
 * Whether Auth.js's session, asked now, has someone signed in: a clear yes only, a user with an email. A no, an error, a
 * reply that isn't a session, no connection and a slow answer are all a no. What it returns is neither stored nor logged.
 */
export async function signedInNow(): Promise<boolean> {
  try {
    const reply = await fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(8000) });
    const session: { user?: { email?: unknown } } | null = reply.ok ? await reply.json() : null;
    return typeof session?.user?.email === "string" && session.user.email !== "";
  } catch {
    return false;
  }
}
