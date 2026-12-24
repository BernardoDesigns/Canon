/** What stands in for the real documents client in the read-only demo (docs/specs/demo-samples.md). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Setup } from "../../components/documents/documents.ts";

const SETUP = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../demo/mine/setup.json"), "utf8")) as Setup;
/** The tab's own memory. */
const storage = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
};
const refuses = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => { throw new Error("SecurityError"); } };

/** A page opened anew: the module starts over, and the tab's memory stays. */
async function open(look = vi.fn(async () => ({ ok: true as const, data: SETUP }))) {
  vi.resetModules();
  const demo = await import("../../components/documents/demo.ts");
  return { ...demo, look, client: demo.demoDocumentsClient({ look }) };
}
const watch = { setup: () => {}, refused: () => {} };

beforeEach(() => vi.stubGlobal("sessionStorage", storage()));
afterEach(() => vi.unstubAllGlobals());

describe("the demo's own company", () => {
  it("starts empty, and asks the server for nothing until the documents are added", async () => {
    const { client, look, samplesAdded } = await open();
    expect(await client.look()).toMatchObject({ ok: true, data: { state: "empty", answers: false, documents: [] } });
    expect([look.mock.calls.length, samplesAdded()]).toEqual([0, false]);
  });

  it("is the finished one once they are added, asked for once, and still after a reload", async () => {
    const first = await open();
    expect(await first.client.addSamples()).toEqual({ ok: true, data: SETUP });
    expect(await first.client.look()).toEqual({ ok: true, data: SETUP });
    expect(first.look).toHaveBeenCalledTimes(1);
    const reloaded = await open();
    expect(await reloaded.client.look()).toEqual({ ok: true, data: SETUP });
  });

  it("is empty again after starting over, and in another tab", async () => {
    const { client, samplesAdded } = await open();
    await client.addSamples();
    expect(await client.startOver()).toMatchObject({ ok: true, data: { documents: [] } });
    expect(samplesAdded()).toBe(false);
    await client.addSamples();
    vi.stubGlobal("sessionStorage", storage());
    expect((await open()).samplesAdded()).toBe(false);
  });

  it("stays empty when the server can't give it, and says why", async () => {
    const { client, samplesAdded } = await open(vi.fn(async () => ({ ok: false, status: 429, state: "rate_limited", error: "Too many requests." })) as never);
    expect(await client.addSamples()).toMatchObject({ ok: false, status: 429 });
    expect(samplesAdded()).toBe(false);
  });

  it("still works in a browser that refuses to remember, until the page is reloaded", async () => {
    vi.stubGlobal("sessionStorage", refuses);
    const { client, samplesAdded } = await open();
    await client.addSamples();
    expect(samplesAdded()).toBe(true);
    await client.startOver();
    expect(samplesAdded()).toBe(false);
  });

  it("follows the tab when another page of it started over", async () => {
    const earlier = await open();
    await earlier.client.addSamples();
    await (await open()).client.startOver();
    expect(earlier.samplesAdded()).toBe(false);
  });

  it("tells whoever listens, and sends no file anywhere", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    const { client, look, onSamplesAdded } = await open();
    const heard = vi.fn();
    const stop = onSamplesAdded(heard);
    await client.addSamples();
    await client.read([new File(["x"], "mine.pdf")], watch);
    await client.startOver();
    stop();
    await client.addSamples();
    expect(heard).toHaveBeenCalledTimes(2);
    expect([fetched.mock.calls.length, look.mock.calls.length]).toEqual([0, 1]);
  });
});
