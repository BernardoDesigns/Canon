"use client";
/**
 * For a page whose steps are addresses. A press on a link to another step changes the address in place, which Next keeps in
 * step with `useSearchParams`, so the page isn't fetched again and the browser's Back button goes one step back. The links
 * are real: a new tab, a reload and a shared address open the same step.
 */
import type { MouseEvent, ReactNode } from "react";
import { plainPress } from "../clause/clause.ts";

export function StepLinks({ children }: { children: ReactNode }) {
  const step = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest("a");
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname || !plainPress(e)) return;
    e.preventDefault();
    history.pushState(null, "", link.href);
    scrollTo(0, 0);
  };
  return <div onClickCapture={step}>{children}</div>;
}
