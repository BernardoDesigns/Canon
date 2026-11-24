/**
 * Stops the clock for one story, so its countdown always reads the same. Not
 * Storybook's spyOn, which reads the clock itself each time it is called.
 */
export const CLOCK_STOPPED_AT = Date.parse("2026-11-22T12:00:00Z");

export const setClock = (at: number) => {
  Date.now = () => at;
};

/** A story's `beforeEach`. */
export function stopClock() {
  const realNow = Date.now;
  setClock(CLOCK_STOPPED_AT);
  return () => {
    Date.now = realNow;
  };
}
