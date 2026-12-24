import { NeedsDocuments } from "../../../../components/documents/NeedsDocuments.tsx";
import { GraphPage } from "../../../../components/graph/GraphPage.tsx";
import { tenantOrNotFound } from "../../tenant.ts";

export const metadata = { title: "How it's built · Canon" };

/** How one policy of the company is built. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params, searchParams }: { params: Promise<{ tenant: string }>; searchParams: Promise<{ policy?: string | string[] }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  const { policy } = await searchParams;
  const company = { id: tenant.id, name: tenant.name };
  return (
    <NeedsDocuments key={tenant.id} company={company} section="wiki">
      <GraphPage company={company} policy={typeof policy === "string" ? policy : undefined} />
    </NeedsDocuments>
  );
}
