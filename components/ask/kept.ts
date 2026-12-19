/**
 * A question kept through signing in (docs/specs/s4b-2b-signing-in.md). It lives in the
 * browser tab's own session storage, one copy for each company, so another tab never has
 * it and one company's never shows under another. Storage that is blocked or holds
 * something unreadable is the same as nothing kept: nothing here throws. No React.
 */

export type Kept = { question: string; date: string | null };

const PREFIX = "canon:ask:kept:";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The tab's storage, or null when the browser blocks it. */
function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function keep(company: string, kept: Kept, storage: Storage | null = tabStorage()): void {
  try {
    storage?.setItem(PREFIX + company, JSON.stringify(kept));
  } catch {
    // Full or blocked: signing in still works, with an empty box after it.
  }
}

/** What was kept for this company, which is then no longer kept. Null when nothing readable was. */
export function takeKept(company: string, storage: Storage | null = tabStorage()): Kept | null {
  try {
    const raw = storage?.getItem(PREFIX + company);
    storage?.removeItem(PREFIX + company);
    const found: unknown = raw ? JSON.parse(raw) : null;
    if (typeof found !== "object" || found === null) return null;
    const { question, date } = found as Record<string, unknown>;
    if (typeof question !== "string" || !question) return null;
    return { question, date: typeof date === "string" && DAY.test(date) ? date : null };
  } catch {
    return null;
  }
}

/** Every question kept in this tab, for every company. */
export function clearKept(storage: Storage | null = tabStorage()): void {
  try {
    if (!storage) return;
    const mine = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key) => key?.startsWith(PREFIX));
    for (const key of mine) storage.removeItem(key!);
  } catch {
    // Blocked: there is nothing of ours to clear.
  }
}
