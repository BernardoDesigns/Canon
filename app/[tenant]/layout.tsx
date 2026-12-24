import type { ReactNode } from "react";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { AppKbProvider } from "../../components/providers/AppKbProvider.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { DemoProvider } from "../../components/providers/DemoProvider.tsx";
import { demoMode } from "../../auth/env.ts";
import { tenantOptions, tenantOrNotFound } from "./tenant.ts";

/** Carbon's UI shell around every page of one tenant (plan section 4). */
export default async function TenantLayout({ children, params }: { children: ReactNode; params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  return (
    <DemoProvider on={demoMode() === "readonly"}>
      <AppKbProvider tenant={tenant.id}>
        {/* The Ask page's question and reply wait here while someone looks at another page of the company. */}
        <AskKeepProvider company={tenant.id}>
          <AppShell tenants={tenantOptions()} tenant={tenant.id}>
            {children}
          </AppShell>
        </AskKeepProvider>
      </AppKbProvider>
    </DemoProvider>
  );
}
