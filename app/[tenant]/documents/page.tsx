import { notFound } from "next/navigation.js";
import { demoMode, isHosted } from "../../../auth/env.ts";
import { DocumentsRoute } from "../../../components/documents/DocumentsRoute.tsx";
import { SECTIONS, sectionsOf } from "../../../components/shell/sections.ts";
import { tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "documents")!;
export const metadata = { title: `${section.label} · Canon` };

/** The signed-in person's own documents, or in the read-only demo the samples. No example company takes any, so there it isn't found. The data is fetched in the browser, through the API's own checks. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  if (!sectionsOf(tenant.id).includes(section)) notFound();
  return <DocumentsRoute company={tenant} hosted={isHosted() && demoMode() !== "readonly"} />;
}
