"use client";
/** The Review page at its address. */
import { useSearchParams } from "next/navigation.js";
import { StepLinks } from "../shell/StepLinks.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import type { Closed } from "./review.ts";
import { ReviewPage } from "./ReviewPage.tsx";

export function ReviewRoute({ company, closed }: { company: TenantOption; closed?: Closed }) {
  const at = useSearchParams();
  return (
    <StepLinks>
      <ReviewPage company={company} reason={at.get("reason") ?? undefined} question={at.get("question") ?? undefined} closed={closed} />
    </StepLinks>
  );
}
