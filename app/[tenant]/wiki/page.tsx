import { demoMode } from "../../../auth/env.ts";
import { NeedsDocuments } from "../../../components/documents/NeedsDocuments.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { WikiPage } from "../../../components/wiki/WikiPage.tsx";
import { tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "wiki")!;
export const metadata = { title: `${section.label} · Canon` };

/** The company's rules in force, to browse and search. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params, searchParams }: { params: Promise<{ tenant: string }>; searchParams: Promise<{ policy?: string | string[] }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  const { policy } = await searchParams;
  // Keyed by company, so that switching starts the page over.
  const company = { id: tenant.id, name: tenant.name };
  return (
    <NeedsDocuments key={tenant.id} company={company} section="wiki">
      <WikiPage company={company} demo={demoMode() === "readonly"} policy={typeof policy === "string" ? policy : undefined} />
    </NeedsDocuments>
  );
}
