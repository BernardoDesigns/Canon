/**
 * Sketch round: the notice after switching company (docs/sketches/company-switch/sketch.md).
 * Each story is the moment after the switch from Halden Goods to Brightwater Labs.
 * Nothing here works. Sketches only: this goes when S4b-3b is built.
 */
import { InlineNotification, Popover, PopoverContent, ToastNotification } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { EmptyState } from "../../components/shell/EmptyState.tsx";
import { SECTIONS, sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const COMPANY = fixtures("brightwater-labs").tenant;
const TYPED = "Your typed question was cleared when you switched company.";
const WAITING = "The question you were waiting on was dropped. It may still use one of today's questions.";

type Args = { option: 1 | 2 | 3; section: "ask" | "wiki"; text: string };

/** Hangs a new part from the real switcher, kept inside the screen. */
function AtSwitcher({ children }: { children: ReactNode }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const box = document.querySelector("#canon-tenant-switcher")!.getBoundingClientRect();
    setLeft(Math.min(box.left, window.innerWidth - 304));
  }, []);
  if (left === null) return null;
  return createPortal(<div style={{ position: "fixed", insetBlockStart: "3rem", insetInlineStart: left, zIndex: 9000 }}>{children}</div>, document.body);
}

function Sketch({ option, section, text }: Args) {
  return (
    <AskKeepProvider company={COMPANY.id}>
      <AppShell tenants={COMPANIES} tenant={COMPANY.id}>
        {option === 1 && (
          <InlineNotification
            kind="info"
            lowContrast
            title=""
            subtitle={text}
            style={{ maxInlineSize: "none", marginBlockEnd: "var(--canon-space-block)" }}
          />
        )}
        {option === 2 && (
          <div style={{ position: "fixed", insetBlockStart: "3rem", insetInlineEnd: 0, zIndex: 1 }}>
            <ToastNotification kind="info" lowContrast title="" subtitle={text} timeout={0} style={{ paddingBlockStart: "var(--canon-space-stack)", marginBlockStart: "var(--canon-space-inline)" }} />
          </div>
        )}
        {option === 3 && (
          <AtSwitcher>
            <Popover open align="bottom-start">
              <span />
              <PopoverContent>
                <p style={{ padding: "var(--canon-space-stack)", inlineSize: "18rem", whiteSpace: "normal" }}>{text}</p>
              </PopoverContent>
            </Popover>
          </AtSwitcher>
        )}
        {section === "ask" ? (
          <LiveAsk company={COMPANY} today="2026-11-22" signedIn />
        ) : (
          <EmptyState section={SECTIONS.find((s) => s.id === "wiki")!} tenantName={COMPANY.name} />
        )}
      </AppShell>
    </AskKeepProvider>
  );
}

const meta: Meta<typeof Sketch> = { title: "Sketches/Company switch", component: Sketch, parameters: { layout: "fullscreen" } };
export default meta;
type Story = StoryObj<typeof Sketch>;

const at = (option: Args["option"], section: Args["section"], text: string): Story => ({
  args: { option, section, text },
  parameters: {
    kb: { tenant: COMPANY.id },
    nextjs: { appDirectory: true, navigation: { pathname: sectionHref(COMPANY.id, section) } },
  },
});

export const Opt1Typed = at(1, "ask", TYPED);
export const Opt1Waiting = at(1, "ask", WAITING);
export const Opt1Wiki = at(1, "wiki", TYPED);
export const Opt2Typed = at(2, "ask", TYPED);
export const Opt2Waiting = at(2, "ask", WAITING);
export const Opt2Wiki = at(2, "wiki", TYPED);
export const Opt3Typed = at(3, "ask", TYPED);
export const Opt3Waiting = at(3, "ask", WAITING);
export const Opt3Wiki = at(3, "wiki", TYPED);
