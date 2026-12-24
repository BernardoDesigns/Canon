/**
 * The bookshelf on every page, as plain numbers: one book for each policy and a line on its spine for each rule in
 * force. The last book leans on the one before it. No React, no fetching.
 */
export type Book = { x: number; width: number; height: number; lines: number; lean: number };
export type ShelfShape = { width: number; height: number; books: Book[] };

/** Past this many the spine is full, so a very long policy doesn't grow the shelf. */
export const MOST_LINES = 8;
const LEAN = 9;
/** Neighbours with as many rules still differ in height, by where they stand. */
const STEPS = [0, 40, 16];

const sin = Math.sin((LEAN * Math.PI) / 180);
const cos = Math.cos((LEAN * Math.PI) / 180);

/** `rules` is how many rules each policy has, in the order the Wiki lists them. */
export function shelfOf(rules: number[]): ShelfShape | null {
  if (rules.length === 0) return null;
  let x = 1;
  const books = rules.map((count, i): Book => {
    const lines = Math.min(count, MOST_LINES);
    const book = { x, width: 24 + 5 * lines, height: 380 + 36 * lines + STEPS[i % STEPS.length]!, lines, lean: 0 };
    x += book.width;
    return book;
  });
  const [before, last] = [books.at(-2), books.at(-1)!];
  if (before) {
    // It stands on its left corner, just far enough away for its side to touch the top of its neighbour, or its own top to touch the side.
    last.lean = LEAN;
    last.x = before.x + before.width + Math.min(last.height * cos, before.height) * (sin / cos);
    x = last.x + last.width * cos;
  }
  return { width: Math.ceil(x) + 1, height: Math.max(...books.map((book) => book.height)) + 1, books };
}

/**
 * Asks for the rules through `load`, one request at a time. Call it on each page until `done` has them: a failure is tried
 * again on the next page and never on a timer, also when that page was opened while the request was still out.
 */
export function shelfAsker(load: () => Promise<number[] | null>, done: (rules: number[]) => void) {
  let asking = false;
  let again = false;
  return async () => {
    if (asking) {
      again = true;
      return;
    }
    asking = true;
    let rules: number[] | null;
    do {
      again = false;
      rules = await load().catch(() => null);
    } while (!rules && again);
    asking = false;
    if (rules) done(rules);
  };
}
