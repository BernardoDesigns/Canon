import { redirect } from "next/navigation.js";
import { isAllowed, parseAllowlist } from "../../auth/allowlist.ts";
import { auth } from "../../auth/config.ts";
import { demoMode } from "../../auth/env.ts";
import { EMAIL_LINK_MAX_AGE_S } from "../../auth/limits.ts";
import { problemFrom, signInWays } from "../../components/signin/signin.ts";
import { SignIn } from "../../components/signin/SignIn.tsx";
import { SignInFrame } from "../../components/signin/SignInFrame.tsx";
import { leave, sendLink, withGitHub } from "./actions.ts";
import { goingTo, type Search } from "./goingTo.ts";

export const metadata = { title: "Sign in · Canon" };

/** The form, or why signing in stopped. Someone who doesn't need it goes straight on: the read-only demo has no accounts. */
export default async function Page({ searchParams }: { searchParams: Search }) {
  const { callbackUrl, error } = await searchParams;
  const to = await goingTo(callbackUrl);
  if (demoMode() === "readonly") redirect(to);
  const email = (await auth())?.user?.email;
  if (isAllowed(email, parseAllowlist(process.env.AUTH_ALLOWLIST))) redirect(to);
  return (
    <SignInFrame>
      <SignIn
        ways={signInWays(process.env)}
        minutes={EMAIL_LINK_MAX_AGE_S / 60}
        problem={email ? "not_listed" : problemFrom([error].flat()[0])}
        sendLink={sendLink.bind(null, to)}
        withGitHub={withGitHub.bind(null, to)}
        leave={email ? leave.bind(null, to) : undefined}
      />
    </SignInFrame>
  );
}
