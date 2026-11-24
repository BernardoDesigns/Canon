/**
 * The demo's list of recorded questions, one story per state in
 * docs/specs/s4b-1b-demo-list.md. The questions and the eval run they are checked
 * against come from the fixtures, through the KbClient provider.
 */
import { Button } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DemoList } from "../../components/ask/DemoList.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import type { KbClient, Result } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { DemoQuestion } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";
const company = (id: string) => COMPANIES.find((c) => c.id === id)!;

type Args = { tenant: string; disabled?: boolean; onPick: (question: DemoQuestion) => void; onRequest: (call: string) => void };

const meta: Meta<Args> = {
  title: "Ask/Demo list",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, onPick: fn(), onRequest: fn() },
  argTypes: { tenant: { control: false }, onRequest: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ background: "var(--canon-color-page)", padding: "var(--canon-space-page-padding)" }}>
        <Story />
      </div>
    ),
  ],
  render: ({ tenant, disabled, onPick }) => (
    <DemoList company={company(tenant)} companies={COMPANIES} disabled={disabled} onPick={onPick} />
  ),
};
export default meta;
type Story = StoryObj<Args>;

/** A hand-made client: the fixtures' own, except for the calls given. */
function WithClient({ client: calls, args }: { client: Partial<KbClient>; args: Args }) {
  const [client] = useState(() => ({ ...fixtureClient(args.tenant), ...calls }));
  return (
    <KbClientProvider client={client}>
      <DemoList company={company(args.tenant)} companies={COMPANIES} disabled={args.disabled} onPick={args.onPick} />
    </KbClientProvider>
  );
}

const questions = (canvasElement: HTMLElement) => within(canvasElement).findAllByRole("listitem");
const buttonIn = (item: HTMLElement) => within(item).getByRole("button");
const showAll = (canvasElement: HTMLElement) => within(canvasElement).findByRole("button", { name: "Show all" });

export const Loading: Story = { parameters: { kb: { tenant: HALDEN, scenario: "loading" } } };

export const FirstSix: Story = {};

export const ShowAll: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(await showAll(canvasElement));
    await expect((await questions(canvasElement)).length).toBeGreaterThan(6);
  },
};

export const IsolationCheck: Story = { args: { tenant: BRIGHTWATER }, parameters: { kb: { tenant: BRIGHTWATER } } };

export const Empty: Story = { parameters: { kb: { tenant: HALDEN, scenario: "empty" } } };

/** The pointer is put over the first question by whoever takes the screenshot. */
export const Hover: Story = {};

export const Focus: Story = {
  play: async ({ canvasElement }) => {
    const [first] = await questions(canvasElement);
    await userEvent.tab();
    await expect(buttonIn(first!)).toHaveFocus();
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvasElement, args }) => {
    for (const item of await questions(canvasElement)) buttonIn(item).click();
    await expect(args.onPick).not.toHaveBeenCalled();
  },
};

/** Not a state of its own in the SPEC: every question of the other company. */
export const ShowAllBrightwater: Story = {
  ...ShowAll,
  name: "Show All, Brightwater",
  args: { tenant: BRIGHTWATER },
  parameters: { kb: { tenant: BRIGHTWATER } },
};

/** Not a state of its own in the SPEC: a question picked by keyboard. The list hands it on and sends nothing. */
export const Picked: Story = {
  render: (args) => {
    const ask: KbClient["ask"] = async (input) => {
      args.onRequest("ask");
      return fixtureClient(args.tenant).ask(input);
    };
    return <WithClient client={{ ask }} args={args} />;
  },
  play: async ({ canvasElement, args }) => {
    const [first] = await questions(canvasElement);
    buttonIn(first!).focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onPick).toHaveBeenCalledTimes(1);
    const { question, as_of } = fixtures(HALDEN).answers.find((answer) => answer.as_of === "2026-01-10")!;
    await expect(args.onPick).toHaveBeenCalledWith(expect.objectContaining({ question, as_of }));
    await expect(args.onRequest).not.toHaveBeenCalled();
  },
};

function DisabledOnPick({ tenant, onPick }: Args) {
  const [disabled, setDisabled] = useState(false);
  return (
    <DemoList
      company={company(tenant)}
      companies={COMPANIES}
      disabled={disabled}
      onPick={(question) => {
        onPick(question);
        setDisabled(true);
      }}
    />
  );
}

/** Not a state of its own in the SPEC: the question that has the focus becomes disabled (F26). */
export const DisabledWhileFocused: Story = {
  render: (args) => <DisabledOnPick {...args} />,
  play: async ({ canvasElement, args }) => {
    const [first] = await questions(canvasElement);
    buttonIn(first!).focus();
    await userEvent.keyboard("{Enter}");
    await expect(buttonIn(first!)).toBeDisabled();
    await expect(args.onPick).toHaveBeenCalledTimes(1);
    await expect(within(canvasElement).getByRole("group", { name: "Recorded questions" })).toHaveFocus();
  },
};

/** Not a state of its own in the SPEC: the list is disabled by a pick, which the tests make on a late question after "Show all". */
export const DisabledByALateQuestion: Story = { render: (args) => <DisabledOnPick {...args} /> };

/** Not a state of its own in the SPEC: the list itself fails to load. What shows then is S4b-1c, so nothing does. */
export const ListUnavailable: Story = { parameters: { kb: { tenant: HALDEN, scenario: "error" } } };

/** Not a state of its own in the SPEC: the questions load, and the eval run they came from doesn't. */
export const EvalRunUnreadable: Story = {
  render: (args) => {
    const evalRun: KbClient["evalRun"] = async () => {
      args.onRequest("evalRun");
      return { ok: false, status: 502, state: "server_error", error: "Something went wrong." };
    };
    return <WithClient client={{ evalRun }} args={args} />;
  },
  play: async ({ canvasElement, args }) => {
    await waitFor(() => expect(args.onRequest).toHaveBeenCalledWith("evalRun"));
    await waitFor(() => expect(within(canvasElement).queryByText("Loading recorded questions")).toBeNull());
  },
};

/** Not a state of its own in the SPEC: seven recorded questions, so six once the one that failed is out, and no "Show all". */
export const SixOrFewer: Story = {
  render: (args) => {
    const demoQuestions: KbClient["demoQuestions"] = async () => {
      const reply = await fixtureClient(args.tenant).demoQuestions();
      return reply.ok ? { ...reply, data: reply.data.slice(2, 9) } : reply;
    };
    return <WithClient client={{ demoQuestions }} args={args} />;
  },
};

let releaseHalden = () => {};

function TwoCompanies({ onPick }: Args) {
  const [tenant, setTenant] = useState(HALDEN);
  const [clients] = useState<Record<string, KbClient>>(() => {
    const halden = fixtureClient(HALDEN);
    // Held at the second step, the eval run, and released by the play function.
    const held = new Promise<void>((resolve) => {
      releaseHalden = resolve;
    });
    const evalRun = async (id: string): Promise<Result<never>> => {
      await held;
      return halden.evalRun(id) as Promise<Result<never>>;
    };
    return { [HALDEN]: { ...halden, evalRun }, [BRIGHTWATER]: fixtureClient(BRIGHTWATER) };
  });
  return (
    <KbClientProvider client={clients[tenant]!}>
      {COMPANIES.map(({ id, name }) => (
        <Button key={id} kind="tertiary" onClick={() => setTenant(id)}>{name}</Button>
      ))}
      <DemoList company={company(tenant)} companies={COMPANIES} onPick={onPick} />
    </KbClientProvider>
  );
}

/**
 * Not a state of its own in the SPEC: a company's questions arriving after someone
 * has switched to another company (F32).
 */
export const ALateReplyForAnotherCompany: Story = {
  render: (args) => <TwoCompanies {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const switchTo = (id: string) => userEvent.click(canvas.getByRole("button", { name: company(id).name }));
    await expect(await canvas.findByText("Loading recorded questions")).toBeVisible();
    await switchTo(BRIGHTWATER);
    await canvas.findByRole("button", { name: /Remote Work Policy/ });
    releaseHalden();
    // Long enough for the late reply to have been shown, if it were going to be.
    await new Promise((resolve) => setTimeout(resolve, 200));
    await expect(canvas.getByRole("button", { name: /Remote Work Policy/ })).toBeVisible();
    await expect(canvas.queryByText(/return something/)).toBeNull();

    // Back, with the list loading again, and none of the other company's questions meanwhile or after.
    await userEvent.click(await showAll(canvasElement));
    await switchTo(HALDEN);
    await expect((await canvas.findAllByText(/return something/)).length).toBe(2);
    await expect(canvas.queryByText(/Remote Work Policy/)).toBeNull();
    await expect(await showAll(canvasElement)).toBeVisible();
  },
};
