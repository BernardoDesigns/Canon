import { ReviewRoute } from "../../../components/review/ReviewRoute.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "review")!;
export const metadata = { title: `${section.label} · Canon` };

/** What the company's documents leave open. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  // Keyed by company, so that switching starts the page over.
  return <ReviewRoute key={tenant.id} company={{ id: tenant.id, name: tenant.name }} />;
}
