import { demoMode, isHosted } from "../../../auth/env.ts";
import { NeedsDocuments } from "../../../components/documents/NeedsDocuments.tsx";
import { ReviewRoute } from "../../../components/review/ReviewRoute.tsx";
import { OWN_COMPANY, SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "review")!;
export const metadata = { title: `${section.label} · Canon` };

/** What the company's documents leave open, and settling it. The gate refuses to save where this says it is closed. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  const company = { id: tenant.id, name: tenant.name };
  const closed = demoMode() === "readonly" ? "demo" : tenant.id === OWN_COMPANY ? "own" : isHosted() ? "hosted" : undefined;
  // Keyed by company, so that switching starts the page over.
  return (
    <NeedsDocuments key={tenant.id} company={company} section="review">
      <ReviewRoute company={company} closed={closed} />
    </NeedsDocuments>
  );
}
