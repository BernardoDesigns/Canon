/**
 * Which render of the Ask page to believe, and what day it is on the server without asking it
 * (docs/specs/s4b-3-leaving.md).
 */
import { describe, expect, it } from "vitest";
import { newest, serverDay, type Render } from "../../components/ask/serverRender.ts";

const HOUR = 3_600_000;
/** Rendered at 22:00 UTC on November 22, first seen when the browser's clock read 5000 and its timer 100. */
const seen: Render = { at: Date.parse("2026-11-22T22:00:00Z"), signedIn: true, clock: 5000, timer: 100 };

describe("the day on the server", () => {
  it("is the render's own day when nothing has passed", () => {
    expect(serverDay(seen, 5000, 100)).toBe("2026-11-22");
  });

  it("turns when midnight passes while the page is away", () => {
    expect(serverDay(seen, 5000 + 3 * HOUR, 100 + 3 * HOUR)).toBe("2026-11-23");
    expect(serverDay(seen, 5000 + 1.9 * HOUR, 100 + 1.9 * HOUR)).toBe("2026-11-22");
  });

  it("follows the clock when the computer slept and the timer stopped", () => {
    expect(serverDay(seen, 5000 + 8 * HOUR, 100 + 1000)).toBe("2026-11-23");
  });

  it("follows the timer when the clock was set back while away", () => {
    expect(serverDay(seen, 5000 - 20 * HOUR, 100 + 3 * HOUR)).toBe("2026-11-23");
    expect(serverDay(seen, 5000 - 20 * HOUR, 100 + 1000)).toBe("2026-11-22");
  });

  it("goes by the larger of the two when the clock was set forward, which a long sleep looks like", () => {
    expect(serverDay(seen, 5000 + 30 * HOUR, 100 + 1000)).toBe("2026-11-24");
  });

  it("never goes back before the render, whatever the clocks do", () => {
    expect(serverDay(seen, 0, 0)).toBe("2026-11-22");
    expect(serverDay(seen, -50 * HOUR, -50 * HOUR)).toBe("2026-11-22");
  });
});

describe("which render to believe", () => {
  it("is the first one seen", () => {
    const { render, isNew } = newest(undefined, 10, false, 7, 3);
    expect(isNew).toBe(true);
    expect(render).toEqual({ at: 10, signedIn: false, clock: 7, timer: 3 });
  });

  it("is a newer one, with the clocks as they read then", () => {
    const { render, isNew } = newest(seen, seen.at + 1, false, 9000, 400);
    expect(isNew).toBe(true);
    expect(render).toEqual({ at: seen.at + 1, signedIn: false, clock: 9000, timer: 400 });
  });

  it("is never an older one, nor the same one again, whatever it says", () => {
    for (const at of [seen.at, seen.at - 1]) {
      const { render, isNew } = newest(seen, at, false, 9000, 400);
      expect(isNew).toBe(false);
      expect(render).toBe(seen);
    }
  });
});
