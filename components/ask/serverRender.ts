/**
 * The server makes the Ask page, and the browser's Back can bring an older copy of it back from its cache, with the
 * day and the sign-in it had then (docs/specs/s4b-3-leaving.md). What the page believes comes from the newest render it
 * has seen, never from an older one. Nothing is asked of the server to find that out. No React.
 */

/** A render of the page: when the server made it (epoch ms), what it said, and what the browser's clocks read when it was first seen. */
export type Render = { at: number; signedIn: boolean; timer: number; clock: number };

/**
 * The render to go by: the one given when it is newer than the one known, else the known one. A copy of an older (or the
 * same) render moves nothing, whatever it says. `isNew` is whether the given one is the newest.
 */
export function newest(known: Render | undefined, at: number, signedIn: boolean, clock = Date.now(), timer = performance.now()) {
  return known && at <= known.at ? { render: known, isNew: false } : { render: { at, signedIn, timer, clock }, isNew: true };
}

/**
 * The UTC day it is on the server: the render's own time, plus what has passed since it was first seen. Both the browser's timer
 * and its clock say how long that is, and the larger counts: the timer stops when a computer sleeps, and the clock can be set
 * back. A clock set forward is taken for a long sleep. The elapsed time is never negative.
 */
export function serverDay(render: Render, clock = Date.now(), timer = performance.now()): string {
  const passed = Math.max(0, timer - render.timer, clock - render.clock);
  return new Date(render.at + passed).toISOString().slice(0, 10);
}
