/** Signing out (docs/specs/login-pages.md), in the frame every sign-in page has. Nothing is sent. */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { SignInFrame } from "../../components/signin/SignInFrame.tsx";
import { SignOut } from "../../components/signin/SignOut.tsx";

const meta: Meta<typeof SignOut> = {
  title: "Sign in/Sign out",
  component: SignOut,
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: "/sign-out" } } },
  args: { leave: async () => {} },
  render: (args) => (
    <SignInFrame>
      <SignOut {...args} />
    </SignInFrame>
  ),
};
export default meta;
type Story = StoryObj<typeof SignOut>;

export const Default: Story = {};
export const Fails: Story = { args: { leave: () => Promise.reject(new Error("offline")) } };
