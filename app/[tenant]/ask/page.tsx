import { demoMode } from "../../../auth/env.ts";
import { DemoAsk } from "../../../components/ask/DemoAsk.tsx";
import { EmptyState } from "../../../components/shell/EmptyState.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOptions, tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "ask")!;
export const metadata = { title: `${section.label} · Canon` };

/** The recorded questions in read-only demo mode. Empty outside it until live asking (S4b-2). */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  if (demoMode() !== "readonly") return <EmptyState section={section} tenantName={tenant.name} />;
  const today = new Date().toISOString().slice(0, 10);
  return <DemoAsk company={{ id: tenant.id, name: tenant.name }} companies={tenantOptions()} today={today} />;
}
