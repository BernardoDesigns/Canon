import type { ReactNode } from "react";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { AppKbProvider } from "../../components/providers/AppKbProvider.tsx";
import { tenantOptions, tenantOrNotFound } from "./tenant.ts";

/** Carbon's UI shell around every page of one tenant (plan section 4). */
export default async function TenantLayout({ children, params }: { children: ReactNode; params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  return (
    <AppKbProvider tenant={tenant.id}>
      <AppShell tenants={tenantOptions()} tenant={tenant.id}>
        {children}
      </AppShell>
    </AppKbProvider>
  );
}
