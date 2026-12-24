"use server";
/** What the sign-in pages' buttons do, through Auth.js. `to` is the page to come back to. */
import { AuthError } from "next-auth";
import { redirect } from "next/navigation.js";
import { signIn, signOut } from "../../auth/config.ts";
import type { Sent } from "../../components/signin/SignIn.tsx";
import { signInHref } from "../../components/signin/returnPath.ts";
import { linkSent } from "../../components/signin/signin.ts";

export async function sendLink(to: string, email: string): Promise<Sent> {
  try {
    return linkSent(await signIn("email", { email, redirectTo: to, redirect: false })) ? "sent" : "failed";
  } catch (error) {
    if (error instanceof AuthError && error.type === "AccessDenied") return "not_listed";
    console.error("[canon] A sign-in link wasn't sent:", error);
    return "failed";
  }
}

export async function withGitHub(to: string): Promise<void> {
  await signIn("github", { redirectTo: to });
}

/** Ends the session. `to` stays the page to come back to, also when the next sign-in goes wrong. */
export async function leave(to: string): Promise<void> {
  await signOut({ redirectTo: to, redirect: false });
}

export async function leaveForSignIn(to: string): Promise<void> {
  await leave(to);
  redirect(signInHref(to));
}
