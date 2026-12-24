/** The sign-in pages (docs/specs/login-pages.md), one story per state. Each story answers for the server itself, so nothing is sent. */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ComponentProps } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { SignIn, type Sent } from "../../components/signin/SignIn.tsx";
import { SignInFrame } from "../../components/signin/SignInFrame.tsx";

const NEVER = () => new Promise<Sent>(() => {});
const reply = (sent: Sent) => async () => sent;
/** 64 characters, the longest a real address is likely to be. */
const LONGEST = "alexandrina.konstantinopoulos-featherstonehaugh@larkspur.example";

const meta: Meta<typeof SignIn> = {
  title: "Sign in/Pages",
  component: SignIn,
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: "/sign-in" } } },
  args: { ways: { email: true, github: true }, minutes: 10, sendLink: reply("sent"), withGitHub: async () => {} },
  render: (args) => (
    <SignInFrame>
      <SignIn {...args} />
    </SignInFrame>
  ),
};
export default meta;
type Story = StoryObj<typeof SignIn>;

/** The form with `typed` in it, sent. */
const send = (typed: string, args: Partial<ComponentProps<typeof SignIn>> = {}): Story => ({
  args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    if (typed) await userEvent.type(canvas.getByRole("textbox", { name: "Email" }), typed);
    await userEvent.click(canvas.getByRole("button", { name: "Email me a link" }));
  },
});

export const Default: Story = {};
export const EmailOnly: Story = { args: { ways: { email: true, github: false } } };
export const GitHubOnly: Story = { args: { ways: { email: false, github: true } } };
export const NoWay: Story = { args: { ways: { email: false, github: false } } };
export const NoAddress = send("");
export const BadAddress = send("casey@larkspur");
/** Pressed again while the first is still out, which sends nothing more. */
export const Sending: Story = {
  args: { sendLink: fn(NEVER) },
  play: async (context) => {
    await send("casey@larkspur.example").play!(context);
    await userEvent.keyboard("{Enter}");
    await userEvent.click(within(context.canvasElement).getByRole("button", { name: "Sending" }));
    await expect(context.args.sendLink).toHaveBeenCalledTimes(1);
  },
};
export const SendingFailed = send("casey@larkspur.example", { sendLink: reply("failed") });
export const CheckYourEmail = send("casey@larkspur.example");
export const LongestAddress = send(LONGEST);
export const RefusedAddress = send("casey@larkspur.example", { sendLink: reply("not_listed") });
export const NotOnTheList: Story = { args: { problem: "not_listed" } };
export const TakenOffTheList: Story = { args: { problem: "not_listed", leave: async () => {} } };
export const CantLeave: Story = { args: { problem: "not_listed", leave: () => Promise.reject(new Error("offline")) } };
export const OldLink: Story = { args: { problem: "old_link" } };
export const OtherFailure: Story = { args: { problem: "other" } };
export const GitHubFails: Story = { args: { withGitHub: () => Promise.reject(new Error("offline")) } };
