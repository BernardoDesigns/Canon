/**
 * Keeps `el` where it stood on the screen, `top` px below its top edge, while the page around it changes size, until the
 * reader scrolls or `ms` have passed. The quote an answer opens a clause from stays under the reader's eye when the
 * page comes back from the clause's page (docs/specs/s1b-clause-page.md), and when the panel beside the answer opens and
 * closes (docs/specs/s1c-clause-panel.md). Returns a function that stops it.
 */
export function holdPlace(el: Element, top: number, ms: number): () => void {
  const place = () => window.scrollBy(0, el.getBoundingClientRect().top - top);
  place();
  const watch = new ResizeObserver(place);
  watch.observe(document.body);
  const stop = new AbortController();
  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) window.addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true });
  const timer = setTimeout(() => stop.abort(), ms);
  stop.signal.addEventListener("abort", () => (watch.disconnect(), clearTimeout(timer)));
  return () => stop.abort();
}
