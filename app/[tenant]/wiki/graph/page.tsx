import { GraphPage } from "../../../../components/graph/GraphPage.tsx";
import { tenantOrNotFound } from "../../tenant.ts";

export const metadata = { title: "How it's built · Canon" };

/** How one policy of the company is built. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params, searchParams }: { params: Promise<{ tenant: string }>; searchParams: Promise<{ policy?: string | string[] }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  const { policy } = await searchParams;
  return <GraphPage key={tenant.id} company={{ id: tenant.id, name: tenant.name }} policy={typeof policy === "string" ? policy : undefined} />;
}
