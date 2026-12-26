import { vi } from "vitest";

export const STORE_URL = "https://store.test";
export const STORE_TOKEN = "store-token";

/**
 * Stands in for Upstash behind `fetch`: each command runs whole, one after another, as Redis does.
 * `down` makes it fail, and `now` moves its clock.
 */
export function fakeRedis(now = Date.now()) {
  const data = new Map<string, { n: number; until: number }>();
  const redis = {
    data, now, down: null as null | "no reply" | "error" | "refuses" | "nonsense" | "no count" | "too low" | "after the next one",
    requests: [] as { url: string; authorization: string | null; body: string }[],
  };
  const alive = (key: string) => {
    if ((data.get(key)?.until ?? Infinity) <= redis.now) data.delete(key);
    return data.get(key);
  };
  const run = ([command, key = "", arg]: [string, string?, number?]) => {
    const entry = alive(key);
    if (command === "GET") return entry ? String(entry.n) : null;
    if (command === "INCRBY") {
      data.set(key, { n: (entry?.n ?? 0) + arg!, until: entry?.until ?? Infinity });
      return data.get(key)!.n;
    }
    if (command === "PEXPIREAT" && entry) return (entry.until = arg!), 1;
    throw new Error(`fake-redis doesn't know ${command}`);
  };
  vi.stubGlobal("fetch", vi.fn(async (url: URL | string, init: RequestInit) => {
    redis.requests.push({ url: String(url), authorization: new Headers(init.headers).get("authorization"), body: String(init.body) });
    await new Promise((r) => setImmediate(r));
    if (redis.down === "no reply") throw new TypeError("fetch failed");
    if (redis.down === "error") return new Response("{}", { status: 503 });
    const commands = JSON.parse(String(init.body)) as [string, string?, number?][];
    if (redis.down === "refuses") return Response.json(commands.map(() => ({ error: "ERR quota" })));
    const wrong = { nonsense: "soon", "no count": null, "too low": 0 } as Record<string, unknown>;
    if (redis.down && redis.down in wrong) return Response.json(commands.map(() => ({ result: wrong[redis.down!] })));
    if (redis.down === "after the next one") redis.down = "error";
    return Response.json(commands.map((c) => ({ result: run(c) })));
  }));
  return redis;
}
