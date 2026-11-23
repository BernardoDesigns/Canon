import { EmptyState } from "../../../components/shell/EmptyState.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "review")!;
export const metadata = { title: `${section.label} · Canon` };

/** Empty until Phase 3. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  return <EmptyState section={section} tenantName={tenant.name} />;
}
