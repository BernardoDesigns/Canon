/**
 * Server-only tenant lookup for pages. The tenant comes from the URL only, and
 * the same assertTenant the API uses decides whether it exists. An unknown
 * tenant is a 404. Only ids and names reach the browser (sign-in waits, plan Q1).
 */
import { notFound } from "next/navigation.js";
import { assertTenant, loadTenants } from "../../engine/tenants.ts";
import { OWN_COMPANY } from "../../components/shell/sections.ts";
import type { TenantOption } from "../../components/shell/TenantSwitcher.tsx";

/** A person's own company, by its address only: whose it is comes from the sign-in, on each request for data. In the read-only demo it is the same finished one for everyone. */
const OWN: TenantOption = { id: OWN_COMPANY, name: "Your company" };

export function tenantOrNotFound(id: string): TenantOption {
  if (id === OWN_COMPANY) return OWN;
  try {
    return assertTenant(decodeURIComponent(id));
  } catch {
    return notFound();
  }
}

export function tenantOptions(): TenantOption[] {
  return [...loadTenants().map(({ id, name }) => ({ id, name })), OWN];
}
