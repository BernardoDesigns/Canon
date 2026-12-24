"use client";
/** The Documents page at its address, with the real client, or the demo's. */
import { useState } from "react";
import { useIsDemo } from "../providers/DemoProvider.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { documentsClient } from "./client.ts";
import { demoDocumentsClient } from "./demo.ts";
import { DocumentsPage } from "./DocumentsPage.tsx";

export function DocumentsRoute({ company, hosted }: { company: TenantOption; hosted: boolean }) {
  const demo = useIsDemo();
  const [client] = useState(() => (demo ? demoDocumentsClient() : documentsClient()));
  return <DocumentsPage company={company} client={client} hosted={hosted} />;
}
