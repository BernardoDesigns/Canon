"use client";
/**
 * The app's side of the data seam: the real kbClient for the tenant in the
 * URL. Only app/[tenant]/layout.tsx uses this. Storybook never does; it gives
 * the shell the fixture client instead.
 */
import { useMemo, type ReactNode } from "react";
import { kbClient } from "../../lib/kb/client.ts";
import { KbClientProvider } from "./KbClientProvider.tsx";

export function AppKbProvider({ tenant, children }: { tenant: string; children: ReactNode }) {
  const client = useMemo(() => kbClient(tenant), [tenant]);
  return <KbClientProvider client={client}>{children}</KbClientProvider>;
}
