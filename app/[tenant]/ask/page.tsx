import { auth } from "../../../auth/config.ts";
import { demoMode } from "../../../auth/env.ts";
import { DemoAsk } from "../../../components/ask/DemoAsk.tsx";
import { LiveAsk } from "../../../components/ask/LiveAsk.tsx";
import { NeedsDocuments } from "../../../components/documents/NeedsDocuments.tsx";
import { SECTIONS } from "../../../components/shell/sections.ts";
import { tenantOptions, tenantOrNotFound } from "../tenant.ts";

const section = SECTIONS.find((s) => s.id === "ask")!;
export const metadata = { title: `${section.label} · Canon` };

/** The recorded questions in read-only demo mode, and the question box outside it. */
export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const tenant = tenantOrNotFound((await params).tenant);
  const company = { id: tenant.id, name: tenant.name };
  // The server's own day, so that "Today" says what the server answers as of.
  const today = new Date().toISOString().slice(0, 10);
  // Keyed by company, so that switching starts the page over: nothing typed or waiting carries across.
  if (demoMode() !== "readonly") {
    // Signed out, the page opens on the panel to sign in, so the box is never sent to someone who can't use it.
    const signedIn = Boolean((await auth())?.user?.email);
    return (
      <NeedsDocuments key={tenant.id} company={company} section="ask">
        <LiveAsk company={company} today={today} signedIn={signedIn} renderedAt={Date.now()} />
      </NeedsDocuments>
    );
  }
  return (
    <NeedsDocuments key={tenant.id} company={company} section="ask">
      <DemoAsk company={company} companies={tenantOptions()} today={today} />
    </NeedsDocuments>
  );
}
