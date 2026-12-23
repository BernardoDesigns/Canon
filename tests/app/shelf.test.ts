import { describe, expect, it } from "vitest";
import { MOST_LINES, shelfOf } from "../../components/ask/shelf.ts";

const radians = (degrees: number) => (degrees * Math.PI) / 180;

describe("the shelf beside the question", () => {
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
