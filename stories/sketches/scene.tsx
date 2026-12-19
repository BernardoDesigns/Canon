/**
 * What the S4b-2b sketches share. The page, the shell and the failure card are the real
 * components. `Into` puts a new part inside them, and `Hide` takes a real part out, so
 * nothing that exists is redrawn. Sketches only: this goes when S4b-2b is built.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { userEvent, waitFor, within } from "storybook/test";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { ApiError } from "../../lib/kb/types.ts";

export const TENANT = "halden-goods";
export const TODAY = "2026-11-22";
export const QUESTION = "How many days do I have to return something?";
export type Failed = { status: number } & ApiError;

export const parameters = {
  layout: "fullscreen",
  kb: { tenant: TENANT },
  nextjs: { appDirectory: true, navigation: { pathname: sectionHref(TENANT, "ask") } },
};

/** The real Ask page in the real shell. Every question gets `reply`. */
export function Scene({ reply, children }: { reply?: Failed; children?: ReactNode }) {
  const [client] = useState<KbClient>(() => {
    const recorded = fixtureClient(TENANT);
    return reply ? { ...recorded, ask: () => Promise.resolve({ ok: false, ...reply }) } : recorded;
  });
  return (
    <KbClientProvider client={client}>
      <AppShell tenants={FIXTURE_TENANTS.map((id) => fixtures(id).tenant)} tenant={TENANT}>
        <LiveAsk company={fixtures(TENANT).tenant} today={TODAY} signedIn />
        {children}
      </AppShell>
    </KbClientProvider>
  );
}

/** Puts `children` beside or inside the real element a selector finds, as soon as it is on the page. */
export function Into({ find, at, children }: { find: string; at: InsertPosition; children: ReactNode }) {
  const [host] = useState(() => Object.assign(document.createElement("div"), { style: "display: contents" }));
  const placed = useRef<Element | null>(null);
  useEffect(() => {
    const place = () => {
      const target = document.querySelector(find);
      if (!target || target === placed.current) return;
      placed.current = target;
      target.insertAdjacentElement(at, host);
    };
    place();
    const watch = new MutationObserver(place);
    watch.observe(document.body, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      host.remove();
    };
  }, []);
  return createPortal(children, host);
}

export const Hide = ({ find }: { find: string }) => <style>{`${find} { display: none !important; }`}</style>;

/** Types the question, presses Ask and waits for the real failure card. */
export async function askIt({ canvasElement }: { canvasElement: HTMLElement }) {
  const canvas = within(canvasElement);
  await userEvent.type(await canvas.findByRole("textbox", { name: "Your question" }), QUESTION);
  await userEvent.click(canvas.getByRole("button", { name: "Ask" }));
  await waitFor(() => {
    if (!canvasElement.querySelector("article")) throw new Error("No failure card yet");
  });
}
