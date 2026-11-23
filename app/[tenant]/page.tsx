import { redirect } from "next/navigation.js";
import { DEFAULT_SECTION, sectionHref } from "../../components/shell/sections.ts";
import { tenantOrNotFound } from "./tenant.ts";

/** A tenant's bare URL opens its first section. */
export default async function TenantHome({ params }: { params: Promise<{ tenant: string }> }) {
  redirect(sectionHref(tenantOrNotFound((await params).tenant).id, DEFAULT_SECTION));
}
