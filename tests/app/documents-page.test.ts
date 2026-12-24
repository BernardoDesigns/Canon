/** The words of the Documents page and its client (docs/specs/documents-page.md). */
import { describe, expect, it, vi } from "vitest";
import { documentsClient } from "../../components/documents/client.ts";
import type { Setup, SetupDocument } from "../../components/documents/documents.ts";

const doc = (more: Partial<SetupDocument> = {}): SetupDocument => ({ name: "terms.pdf", state: "read", reason: null, rules: 9, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [], ...more });
const setup = (more: Partial<Setup> = {}): Setup => ({ state: "ready", answers: true, documents: [doc()], not_compared: null, spent_usd: 0, ...more });

describe("the client", () => {
  const streamed = (...chunks: Uint8Array[]) => new Response(new ReadableStream({ start: (to) => (chunks.forEach((chunk) => to.enqueue(chunk)), to.close()) }));

  it("tells each line as it comes, also when a line, or a letter, arrives in two pieces", async () => {
    const bytes = new TextEncoder().encode(`${JSON.stringify({ refused: [{ name: "café.png", reason: "unsupported" }] })}\n${JSON.stringify(setup())}\n`);
    const middle = bytes.indexOf(0xc3) + 1;
    const [refused, seen] = [vi.fn(), vi.fn()];
    const f = vi.fn(async () => streamed(bytes.slice(0, middle), bytes.slice(middle, middle + 60), bytes.slice(middle + 60)));
    expect(await documentsClient(f as unknown as typeof fetch).read([new File(["x"], "café.png")], { refused, setup: seen })).toEqual({ ok: true, data: null });
    expect(refused).toHaveBeenCalledWith([{ name: "café.png", reason: "unsupported" }]);
    expect(seen).toHaveBeenCalledWith(setup());
  });

  it("sends every file, and no form at all to have the rest read", async () => {
    const f = vi.fn(async (_url: string, _init: RequestInit) => streamed());
    const client = documentsClient(f as unknown as typeof fetch);
    const watch = { refused: vi.fn(), setup: vi.fn() };
    await client.read([new File(["a"], "a.pdf"), new File(["b"], "b.exe")], watch);
    expect(f.mock.calls[0]![0]).toBe("/api/mine/documents");
    expect((f.mock.calls[0]![1].body as FormData).getAll("files").map((file) => (file as File).name)).toEqual(["a.pdf", "b.exe"]);
    await client.read([], watch);
    expect(f.mock.calls[1]![1].body).toBeUndefined();
  });

  it("gives back why the server said no, and how long to wait", async () => {
    const f = async () => Response.json({ state: "rate_limited", error: "Slow down." }, { status: 429, headers: { "retry-after": "12" } });
    expect(await documentsClient(f as typeof fetch).look()).toEqual({ ok: false, status: 429, state: "rate_limited", error: "Slow down.", retry_after_seconds: 12 });
  });
});
