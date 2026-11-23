"use client";
/**
 * The one seam between UI code and data (docs/plans/phase-2.md, section 5).
 *
 * UI code never imports `kbClient` directly. It reads a client from this
 * context: the app provides the real one, Storybook the fixture one, so
 * stories have no path to the network. There is no default client on
 * purpose: a component rendered without a provider throws instead of
 * quietly calling the API.
 *
 * Lives outside lib/kb/ so lib/kb/ stays free of React (plan section 8, rule 1).
 */
import { createContext, useContext, type ReactNode } from "react";
import type { KbClient } from "../../lib/kb/client.ts";

const KbClientContext = createContext<KbClient | null>(null);

export function KbClientProvider({ client, children }: { client: KbClient; children: ReactNode }) {
  return <KbClientContext.Provider value={client}>{children}</KbClientContext.Provider>;
}

export function useKbClient(): KbClient {
  const client = useContext(KbClientContext);
  if (!client) throw new Error("useKbClient: no KbClientProvider above this component");
  return client;
}
