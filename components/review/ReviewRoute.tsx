"use client";
/**
 * The Review page at its address. A press on a link to another step changes the address in place, which Next keeps in step
 * with `useSearchParams`, so the list isn't fetched again and the browser's Back button goes one step back. The links are
 * real: a new tab, a reload and a shared address open the same step.
 */
import { useSearchParams } from "next/navigation.js";
import type { MouseEvent } from "react";
import { plainPress } from "../clause/clause.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import type { Closed } from "./review.ts";
import { ReviewPage } from "./ReviewPage.tsx";

export function ReviewRoute({ company, closed }: { company: TenantOption; closed?: Closed }) {
  const at = useSearchParams();
  const step = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest("a");
    if (!link || link.origin !== location.origin || link.pathname !== location.pathname || !plainPress(e)) return;
    e.preventDefault();
    history.pushState(null, "", link.href);
    scrollTo(0, 0);
  };
  return (
    <div onClickCapture={step}>
      <ReviewPage company={company} reason={at.get("reason") ?? undefined} question={at.get("question") ?? undefined} closed={closed} />
    </div>
  );
}
