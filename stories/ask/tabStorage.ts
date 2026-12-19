/** What a story does to the browser tab's own storage, which is where a question waits through signing in. */

/** A story's `beforeEach`: nothing kept from an earlier story. */
export function clearTabStorage() {
  window.sessionStorage.clear();
}

/** A story's `beforeEach`: the browser refuses all of it, as it does with storage blocked. */
export function blockTabStorage() {
  const real = Object.getOwnPropertyDescriptor(window, "sessionStorage")!;
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
  return () => Object.defineProperty(window, "sessionStorage", real);
}
