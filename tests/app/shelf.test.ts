import { describe, expect, it } from "vitest";
import { MOST_LINES, shelfAsker, shelfOf } from "../../components/shell/shelf.ts";

const radians = (degrees: number) => (degrees * Math.PI) / 180;

describe("the shelf on every page", () => {
  it("has one book for each policy, with a line for each rule", () => {
    expect(shelfOf([2, 1, 5])!.books.map((book) => book.lines)).toEqual([2, 1, 5]);
  });

  it("is not there with no policies", () => {
    expect(shelfOf([])).toBeNull();
  });

  it("stands a single policy up straight", () => {
    expect(shelfOf([3])!.books.map((book) => book.lean)).toEqual([0]);
  });

  it("makes a policy with more rules a wider and taller book, up to a full spine", () => {
    const [few, many] = [shelfOf([1])!.books[0]!, shelfOf([4])!.books[0]!];
    expect(many.width).toBeGreaterThan(few.width);
    expect(many.height).toBeGreaterThan(few.height);
    expect(shelfOf([500])!.books[0]).toEqual(shelfOf([MOST_LINES])!.books[0]);
  });

  it.each([[[2, 1, 5, 5, 5, 4, 3]], [[8, 1]], [[1, 8]], [[1, 1]]])("leans only the last book, and it touches its neighbour without crossing it: %j", (rules) => {
    const { books } = shelfOf(rules)!;
    expect(books.slice(0, -1).every((book) => book.lean === 0)).toBe(true);
    const [before, last] = [books.at(-2)!, books.at(-1)!];
    const lean = radians(last.lean);
    expect(last.lean).toBeGreaterThan(0);
    // How far the last book's left side has come at the height where the two meet.
    const meet = Math.min(before.height, last.height * Math.cos(lean));
    expect(last.x - meet * Math.tan(lean)).toBeCloseTo(before.x + before.width, 5);
  });

  it("keeps every book inside the drawing", () => {
    const { width, height, books } = shelfOf([2, 1, 5, 8, 3])!;
    const last = books.at(-1)!;
    expect(last.x + last.width * Math.cos(radians(last.lean))).toBeLessThanOrEqual(width);
    expect(Math.max(...books.map((book) => book.height))).toBeLessThanOrEqual(height);
  });
});

describe("asking for the shelf's rules", () => {
  /** Each request waits for its own reply, and `replies` says what comes back in order. */
  const asker = () => {
    const waiting: ((rules: number[] | null) => void)[] = [];
    const found: number[][] = [];
    const ask = shelfAsker(() => new Promise((resolve) => waiting.push(resolve)), (rules) => found.push(rules));
    const reply = async (rules: number[] | null) => {
      waiting.at(-1)!(rules);
      await new Promise((resolve) => setTimeout(resolve));
    };
    return { ask, reply, found, sent: () => waiting.length };
  };

  it("sends one request however many pages are opened while it is out", async () => {
    const { ask, reply, found, sent } = asker();
    void ask();
    void ask();
    void ask();
    await reply([2, 1]);
    expect([sent(), found]).toEqual([1, [[2, 1]]]);
  });

  it("doesn't try again by itself after a failure, and does on the next page", async () => {
    const { ask, reply, found, sent } = asker();
    void ask();
    await reply(null);
    expect([sent(), found]).toEqual([1, []]);
    void ask();
    await reply([3]);
    expect([sent(), found]).toEqual([2, [[3]]]);
  });

  it("tries again once when the next page was opened before the failure came", async () => {
    const { ask, reply, found, sent } = asker();
    void ask();
    void ask();
    await reply(null);
    expect(sent()).toBe(2);
    await reply(null);
    expect([sent(), found]).toEqual([2, []]);
  });

  it("takes a lost connection as a failure", async () => {
    const found: number[][] = [];
    await shelfAsker(() => Promise.reject(new TypeError("Failed to fetch")), (rules) => found.push(rules))();
    expect(found).toEqual([]);
  });
});
