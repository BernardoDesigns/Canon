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

/** DEMO_LIVE: "on" lets visitors to the public demo ask the model, unset or empty shows recorded answers only. Anything else throws. */
export function demoLive(env: NodeJS.ProcessEnv = process.env): boolean {
  const v = env.DEMO_LIVE?.trim() ?? "";
  if (v !== "" && v !== "on") throw new Error(`DEMO_LIVE must be empty or "on", got "${v}"`);
  if (v === "on" && demoMode(env) !== "readonly") throw new Error("DEMO_LIVE=on only works in the read-only demo. Set DEMO_MODE=readonly.");
  return v === "on";
}

/** What live questions in the demo can't run without: the AI key, and the store Vercel's Upstash integration sets up. */
const LIVE_NEEDS = ["ANTHROPIC_API_KEY", "KV_REST_API_URL", "KV_REST_API_TOKEN"] as const;

/**
 * Stops a Vercel build of anything but the read-only demo, so a forgotten setting never
 * puts half an app online. With live questions on, it also names each setting that is
 * missing, never its value. Called by next.config.ts.
 */
export function assertHostable(env: NodeJS.ProcessEnv = process.env): void {
  if (!env.VERCEL) return;
  if (demoMode(env) !== "readonly") throw new Error("Only the read-only demo can be hosted for now. Set DEMO_MODE=readonly.");
  const missing = demoLive(env) ? LIVE_NEEDS.filter((name) => !env[name]?.trim()) : [];
  if (missing.length) throw new Error(`Live questions in the demo need ${missing.join(", ")}. Add what is missing, or remove DEMO_LIVE.`);
}
