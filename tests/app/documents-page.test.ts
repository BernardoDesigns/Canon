/** The words of the Documents page and its client (docs/specs/documents-page.md). The page itself is checked by tests/storybook/documents-page.spec.ts. */
import { describe, expect, it, vi } from "vitest";
import { createKeep, type Asked } from "../../components/ask/askKeep.ts";
import { documentsClient } from "../../components/documents/client.ts";
import { addingOf, fillingIn, gaveNothing, hasRoom, heldBy, introOf, leftOver, MAX_DOCUMENTS, MAX_DROP_MB, moneyBack, progressOf, readLine, rowOf, type Setup, type SetupDocument } from "../../components/documents/documents.ts";
import * as server from "../../engine/setup-state.ts";

const doc = (more: Partial<SetupDocument> = {}): SetupDocument => ({ name: "terms.pdf", state: "read", reason: null, rules: 9, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [], ...more });
const setup = (more: Partial<Setup> = {}): Setup => ({ state: "ready", answers: true, documents: [doc()], not_compared: null, spent_usd: 0, ...more });

describe("a document's row", () => {
  it("says how many rules it has, and what else there is to know", () => {
    expect(rowOf(doc())).toEqual({ mark: "read", line: "9 rules", more: [] });
    expect(rowOf(doc({ rules: 1 })).line).toBe("1 rule");
    expect(rowOf(doc({ older: 2, gone: 1, left_out: 1, picture_pages: [3, 4] })).more).toEqual([
      "2 are older wordings, kept for past dates",
      "1 is no longer in force",
      "1 more was left out, because its words weren't found in the document exactly",
      "Pages 3 and 4 are pictures, so they weren't read",
    ]);
  });

  it("names every document it disagrees with", () => {
    expect(rowOf(doc({ rules: 1, disagrees_with: ["a.pdf", "b.md"] }))).toEqual({ mark: "disagrees", line: "1 rule", more: ["Disagrees with a.pdf and b.md"] });
  });

  it("calls a document of only older wordings that", () => {
    expect(rowOf(doc({ rules: 3, older: 3 }))).toEqual({ mark: "read", line: "3 older wordings, kept for past dates", more: [] });
  });

  it("gives every reason a document wasn't read in words of its own", () => {
    const reasons = ["pictures", "damaged", "locked", "empty", "too-long", "unsupported", "no-rules", "not-read", "failed"] as const;
    const lines = reasons.map((reason) => rowOf(doc({ state: "not-read", reason, rules: 0 })));
    expect(lines.every((row) => row.mark === "not-read")).toBe(true);
    expect(new Set(lines.map((row) => row.line)).size).toBe(reasons.length);
    expect(rowOf(doc({ state: "not-read", reason: "pictures", rules: 0, picture_pages: [1] })).more).toEqual([]);
  });

  it("only waits when the money ran out, which is said for the whole company", () => {
    expect(rowOf(doc({ state: "waiting", reason: "daily-budget", rules: 0 }))).toEqual({ mark: "waiting", line: "Waiting", more: [] });
  });
});

describe("the company as a whole", () => {
  it("counts only the rules in force, and only documents that were read", () => {
    const documents = [doc({ older: 2, gone: 1 }), doc({ rules: 3, older: 3 }), doc({ state: "not-read", reason: "locked", rules: 0 })];
    expect(readLine(setup({ documents }))).toBe("2 documents read, 6 rules.");
    expect(readLine(setup({ documents: [doc({ rules: 1 })] }))).toBe("1 document read, 1 rule.");
    expect(readLine(setup({ state: "failed" }))).toBeNull();
    expect(readLine(setup({ state: "comparing" }))).toBeNull();
  });

  it("says when nothing gave a rule, but not when only the model couldn't be reached", () => {
    expect(gaveNothing(setup({ documents: [doc({ state: "not-read", reason: "locked" })] }))).toBe(true);
    expect(gaveNothing(setup({ documents: [doc({ state: "not-read", reason: "failed" })] }))).toBe(false);
    expect(gaveNothing(setup())).toBe(false);
  });

  it("counts a document as done when it is read or can't be", () => {
    const documents = [doc(), doc({ state: "not-read", reason: "empty" }), doc({ state: "reading" }), doc({ state: "waiting" })];
    expect(progressOf(setup({ state: "reading", documents }))).toEqual({ label: "Reading your documents, 2 of 4 done", value: 2, max: 4 });
    expect(progressOf(setup({ state: "comparing" }))).toEqual({ label: "Comparing your documents" });
    expect(progressOf(setup())).toBeNull();
  });

  it("takes more documents unless it is reading, full, or this setup's money is gone. The day's money comes back", () => {
    expect(hasRoom(setup())).toBe(true);
    expect(hasRoom(setup({ state: "reading" }))).toBe(false);
    expect(hasRoom(setup({ documents: Array.from({ length: MAX_DOCUMENTS }, () => doc()) }))).toBe(false);
    expect(hasRoom(setup({ documents: [doc(), doc({ state: "waiting", reason: "setup-budget" })] }))).toBe(false);
    expect(hasRoom(setup({ not_compared: { reason: "setup-budget", documents: ["terms.pdf"] } }))).toBe(false);
    expect(hasRoom(setup({ documents: [doc({ state: "waiting", reason: "daily-budget" })] }))).toBe(true);
  });

  it("offers a newer version only where there is a box for it", () => {
    expect(introOf(setup())).toBe("What Canon answers from. Add a newer version any time, and the old wording is kept.");
    expect(introOf(setup({ documents: Array.from({ length: MAX_DOCUMENTS }, () => doc()) }))).toBe("What Canon answers from.");
  });

  it("has the server's own limits", async () => {
    expect(MAX_DOCUMENTS).toBe(server.MAX_DOCUMENTS);
    expect(MAX_DROP_MB * 1024 * 1024).toBe(server.MAX_DOCUMENTS * server.MAX_DOCUMENT_BYTES);
  });
});

describe("what wasn't done", () => {
  const WINTER = new Date("2026-12-24T12:00:00Z");
  const waiting = (reason: SetupDocument["reason"]) => doc({ state: "waiting", reason, rules: 0 });
  const failed = doc({ state: "not-read", reason: "failed", rules: 0 });
  const left = (more: Partial<Setup>) => leftOver(setup(more), WINTER);

  it("is nothing when all of it was, or while it is going on", () => {
    expect(left({})).toBeNull();
    expect(left({ state: "reading", documents: [waiting(null)] })).toBeNull();
  });

  it("says when the day's money starts again, at midnight UTC in New York's time", () => {
    expect(moneyBack(WINTER)).toBe("7 PM Eastern");
    expect(moneyBack(new Date("2026-07-01T23:59:00Z"))).toBe("8 PM Eastern");
    // The night the clocks go forward: the next midnight UTC is already in summer time.
    expect(moneyBack(new Date("2027-03-14T12:00:00Z"))).toBe("8 PM Eastern");
  });

  it("has no button after the 50¢, because it would only fail again", () => {
    expect(left({ documents: [doc(), waiting("setup-budget"), waiting("setup-budget")] })).toEqual({
      lines: ["2 documents weren't read. This company has used the 50¢ it may spend. Start over with fewer or shorter ones."],
      action: null,
    });
    expect(left({ not_compared: { reason: "setup-budget", documents: ["a"] } })!.action).toBeNull();
  });

  it("offers to read the rest after the day's $2, and after a stop in the middle", () => {
    expect(left({ documents: [waiting("daily-budget")] })).toEqual({
      lines: ["1 document wasn't read, because Canon had used its $2 for the day. Canon gets a new $2 every day at 7 PM Eastern."],
      action: "Read the rest",
    });
    expect(left({ state: "waiting", documents: [waiting(null), waiting(null), waiting(null)] })).toEqual({ lines: ["3 documents are still waiting."], action: "Read the rest" });
  });

  it("offers to try again when the model, the comparing or the pages failed", () => {
    expect(left({ documents: [failed, doc()] })).toEqual({ lines: ["Canon couldn't reach the model for 1 document."], action: "Try again" });
    expect(left({ not_compared: { reason: "failed", documents: ["a", "b"] } })).toEqual({ lines: ["Your documents weren't compared, so Canon can't say yet where they disagree."], action: "Try again" });
    expect(left({ state: "failed", answers: true })!.lines).toEqual(["Canon read your documents but couldn't use them. Answers still come from before."]);
    expect(left({ state: "failed", answers: false })!.lines).toEqual(["Canon read your documents but couldn't use them."]);
  });

  it("offers to try again when it was stopped after the reading, with nothing to answer from yet", () => {
    expect(left({ answers: false, documents: [doc(), doc()] })).toEqual({ lines: ["Canon read 2 documents but was stopped before it could use them."], action: "Try again" });
    expect(introOf(setup({ answers: false }))).toBe("");
  });

  it("says all of it at once with one button, and each money reason once", () => {
    const { lines, action } = left({ documents: [waiting("setup-budget"), waiting("daily-budget"), failed], not_compared: { reason: "daily-budget", documents: ["a"] } })!;
    expect(action).toBe("Read the rest");
    expect(lines).toHaveLength(4);
    expect(lines.join(" ").match(/used its \$2/g)).toHaveLength(1);
  });
});

describe("what the other pages keep", () => {
  const asked: Asked = { client: {} as never, input: { question: "Can I bring a guest?" } as never, waiting: false, steps: [], outcome: { answer: {} } as never, at: 0 };
  const kept = () => Object.assign(createKeep(), { asked: { ...asked }, draft: { value: "Can I bring a guest?", date: null, sent: { value: "Can I bring a guest?", date: null, today: "2026-12-24" } }, policy: "guests", shelf: [2, 3] });

  it("stays while the documents are the same, however often the page is opened", () => {
    const keep = kept();
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ spent_usd: 0.1, documents: [doc(), doc({ state: "not-read", reason: "locked", rules: 0 })] })));
    expect(keep).toMatchObject({ asked, policy: "guests", shelf: [2, 3], company: 0 });
  });

  it("puts the question back in the box, not sent, when a document was added, so that asking again asks", () => {
    const keep = kept();
    const [heard, ask] = [vi.fn(), keep.latestAsk];
    keep.subscribe(heard);
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })));
    expect(keep).toMatchObject({ asked: null, seen: null, draft: { value: "Can I bring a guest?", sent: null }, shelf: null, company: 1 });
    expect(keep.latestAsk, "a reply still on its way must not land").not.toBe(ask);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("knows the answer may be old while documents are being read, and lets go of it when they are done", () => {
    const keep = kept();
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ state: "reading" })), true);
    expect(keep).toMatchObject({ asked, changing: true, putAway: true });
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })));
    expect(keep).toMatchObject({ asked: null, changing: false });
  });

  it("stays while the person reads it, whatever was added meanwhile, and goes at the next page", () => {
    const keep = kept();
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ state: "reading" })), true, "reading");
    expect(keep).toMatchObject({ asked, putAway: false });
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })), false, "reading");
    expect(keep).toMatchObject({ asked, shelf: null, company: 1 });
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })), false, "elsewhere");
    expect(keep).toMatchObject({ asked: null, draft: { value: "Can I bring a guest?", sent: null } });
  });

  it("stays when it was asked after the documents changed", () => {
    const keep = createKeep();
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ state: "reading" })), true, "elsewhere");
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })), false, "elsewhere");
    keep.asked = { ...asked, about: keep.documents };
    keep.documentsAre(heldBy(setup({ documents: [doc(), doc()] })), false, "elsewhere");
    expect(keep.asked).not.toBeNull();
  });

  it("is let go of when a retry makes the pages that failed before, with the same documents", () => {
    const keep = kept();
    keep.documentsAre(heldBy(setup({ state: "failed" })));
    keep.documentsAre(heldBy(setup()));
    expect(keep.asked).toBeNull();
  });

  it("is all let go of when the company is emptied", () => {
    const keep = kept();
    keep.documentsAre(heldBy(setup()));
    keep.documentsAre(heldBy(setup({ state: "empty", answers: false, documents: [] })));
    expect(keep).toMatchObject({ asked: null, draft: null, seen: null, opened: null, from: null, policy: null, shelf: [] });
  });
});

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

describe("the sample documents", () => {
  const samples = setup({ documents: [doc({ name: "a.md" }), doc({ name: "b.pdf", disagrees_with: ["a.md"] })], samples: "2026-12-24" });

  it("show their results one by one, and never as being read", () => {
    const one = fillingIn(samples, 1);
    expect(one.documents.map((d) => rowOf(d).line)).toEqual(["9 rules", "Waiting"]);
    expect(readLine(one)).toBeNull();
    expect(hasRoom(one)).toBe(false);
    expect(addingOf(1, 2)).toEqual({ label: "Adding the sample documents, 1 of 2 done", value: 1, max: 2 });
    expect(addingOf().label).toBe("Adding the sample documents");
  });

  it("are said to be made up, and when they were read", () => {
    const line = "Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on December 24, 2026, and saved what it found.";
    expect(introOf(samples)).toBe(line);
    expect(introOf(fillingIn(samples, 0))).toBe(line);
    expect(introOf({ ...samples, samples: undefined })).toContain("What Canon answers from.");
  });

  it("are asked for at their own address", async () => {
    const f = vi.fn(async () => Response.json(samples));
    expect(await documentsClient(f as unknown as typeof fetch).addSamples()).toEqual({ ok: true, data: samples });
    expect(f).toHaveBeenCalledWith("/api/mine/documents/samples", expect.objectContaining({ method: "POST" }));
  });
});
