/**
 * Server-only tenant lookup for pages. The tenant comes from the URL only, and
 * the same assertTenant the API uses decides whether it exists. An unknown
 * tenant is a 404. Only ids and names reach the browser (sign-in waits, plan Q1).
 */
import { notFound } from "next/navigation.js";
import { assertTenant, loadTenants, type Tenant } from "../../engine/tenants.ts";
import type { TenantOption } from "../../components/shell/TenantSwitcher.tsx";

export function tenantOrNotFound(id: string): Tenant {
  try {
    return assertTenant(decodeURIComponent(id));
  } catch {
    return notFound();
  }
}

export function tenantOptions(): TenantOption[] {
  return loadTenants().map(({ id, name }) => ({ id, name }));
}
