import type { ApiError } from "./types.ts";
import type { Parsed } from "./validate.ts";

export function apiError(status: number, state: ApiError["state"], error: string): Response {
  return Response.json({ state, error } satisfies ApiError, { status });
}

export async function readJson(req: Request): Promise<Parsed<unknown>> {
  try {
    return { ok: true, value: await req.json() };
  } catch {
    return { ok: false, error: "The request body must be JSON" };
  }
}
