/**
 * Carbon's UI shell (plan section 4), one story per state: each section's
 * empty page, both companies, and the tenant dropdown open. Tenant names come
 * from the fixtures, never from config or the engine.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { EmptyState } from "../../components/shell/EmptyState.tsx";
import { SECTIONS, sectionHref, type Section } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";

const TENANTS = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);

type Args = { tenant: string; section: Section["id"] };

function ShellPage({ tenant, section }: Args) {
  const s = SECTIONS.find((x) => x.id === section)!;
  return (
    <AskKeepProvider company={tenant}>
      <AppShell tenants={TENANTS} tenant={tenant}>
        <EmptyState section={s} tenantName={fixtures(tenant).tenant.name} />
      </AppShell>
    </AskKeepProvider>
  );
}

const meta: Meta<typeof ShellPage> = {
  title: "Shell/App shell",
  component: ShellPage,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof ShellPage>;

const at = (tenant: string, section: Section["id"]): Story => ({
  args: { tenant, section },
  parameters: { kb: { tenant }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(tenant, section) } } },
});

export const HaldenWiki = at("halden-goods", "wiki");
export const HaldenAsk = at("halden-goods", "ask");
export const HaldenReview = at("halden-goods", "review");
export const HaldenEvals = at("halden-goods", "evals");
export const BrightwaterWiki = at("brightwater-labs", "wiki");

export const TenantDropdownOpen: Story = {
  ...at("halden-goods", "wiki"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("combobox", { name: /company/i }));
    await expect(await canvas.findByRole("option", { name: "Brightwater Labs" })).toBeVisible();
  },
};

export const ThemeMenuOpen: Story = {
  ...at("halden-goods", "wiki"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^Theme:/ }));
    await expect(await within(document.body).findByRole("menuitemradio", { name: "Use system setting" })).toBeVisible();
  },
};

/** Below lg the side nav hides behind the header's menu button. */
export const SideNavOpenOnPhone: Story = {
  ...at("halden-goods", "ask"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: /open menu/i });
    if (getComputedStyle(button).display === "none") return;
    await userEvent.click(button);
    await expect(canvas.getByRole("link", { name: "Ask" })).toBeVisible();
  },
};
