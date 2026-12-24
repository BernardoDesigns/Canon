import { EvalsRoute } from "../../../components/evals/EvalsRoute.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOptions, tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "evals")!;
export const metadata = { title: `${section.label} · Canon` };

/** The score of each live eval run and the questions behind it. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  // Keyed by company, so that switching starts the page over.
  return <EvalsRoute key={tenant.id} company={{ id: tenant.id, name: tenant.name }} example={tenantOptions()[0]!} />;
}
