import { redirect } from "next/navigation.js";
import { demoMode } from "../../auth/env.ts";
import { SignInFrame } from "../../components/signin/SignInFrame.tsx";
import { SignOut } from "../../components/signin/SignOut.tsx";
import { leaveForSignIn } from "../sign-in/actions.ts";
import { goingTo, type Search } from "../sign-in/goingTo.ts";

export const metadata = { title: "Sign out · Canon" };

/** The read-only demo has no accounts, so there it sends people back, as the sign-in page does. */
export default async function Page({ searchParams }: { searchParams: Search }) {
  const to = await goingTo((await searchParams).callbackUrl);
  if (demoMode() === "readonly") redirect(to);
  return (
    <SignInFrame>
      <SignOut leave={leaveForSignIn.bind(null, to)} />
    </SignInFrame>
  );
}
