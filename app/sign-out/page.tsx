import { SignInFrame } from "../../components/signin/SignInFrame.tsx";
import { SignOut } from "../../components/signin/SignOut.tsx";
import { leaveForSignIn } from "../sign-in/actions.ts";
import { goingTo, type Search } from "../sign-in/goingTo.ts";

export const metadata = { title: "Sign out · Canon" };

export default async function Page({ searchParams }: { searchParams: Search }) {
  const to = await goingTo((await searchParams).callbackUrl);
  return (
    <SignInFrame>
      <SignOut leave={leaveForSignIn.bind(null, to)} />
    </SignInFrame>
  );
}
