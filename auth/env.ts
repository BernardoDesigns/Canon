/**
 * Reads the deployment settings the gate depends on. Unclear values fail loudly
 * instead of quietly picking a mode.
 */

/**
 * True on any hosted deployment: Vercel sets VERCEL on every build and function,
 * and any other production server runs with NODE_ENV=production. Local `next dev`
 * is neither. This errs on the side of "hosted", which only ever refuses more.
 */
export function isHosted(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.VERCEL) || env.NODE_ENV === "production";
}

/** DEMO_MODE: unset or empty for the full app, "readonly" for the public replay demo. Anything else throws. */
export function demoMode(env: NodeJS.ProcessEnv = process.env): "readonly" | null {
  const v = env.DEMO_MODE?.trim() ?? "";
  if (v === "") return null;
  if (v === "readonly") return "readonly";
  throw new Error(`DEMO_MODE must be empty or "readonly", got "${v}"`);
}

/** Stops a Vercel build of anything but the read-only demo, so a forgotten setting never puts half an app online. Called by next.config.ts. */
export function assertHostable(env: NodeJS.ProcessEnv = process.env): void {
  if (env.VERCEL && demoMode(env) !== "readonly") throw new Error("Only the read-only demo can be hosted for now. Set DEMO_MODE=readonly.");
}
