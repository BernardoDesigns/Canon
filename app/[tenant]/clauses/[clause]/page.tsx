import { ClausePage } from "../../../../components/clause/ClausePage.tsx";
import { tenantOrNotFound } from "../../tenant.ts";

export const metadata = { title: "Clause · Canon" };

/** One clause of the company, opened from a quote on an answer or from a shared link. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params }: { params: Promise<{ tenant: string; clause: string }> }) {
  const { tenant: id, clause } = await params;
  const tenant = tenantOrNotFound(id);
  let name = clause;
  try {
    name = decodeURIComponent(clause);
  } catch {
    // Left as it came: the API says there is no such clause.
  }
  return <ClausePage key={`${tenant.id}/${name}`} company={{ id: tenant.id, name: tenant.name }} name={name} />;
}
