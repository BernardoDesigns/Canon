"use client";
/** The Documents page at its address, with the real client. */
import { useState } from "react";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { documentsClient } from "./client.ts";
import { DocumentsPage } from "./DocumentsPage.tsx";

export function DocumentsRoute({ company, hosted }: { company: TenantOption; hosted: boolean }) {
  const [client] = useState(() => documentsClient());
  return <DocumentsPage company={company} client={client} hosted={hosted} />;
}
