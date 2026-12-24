"use server";
/** What the sign-in pages' buttons do, through Auth.js. `to` is the page to come back to. */
import { redirect } from "next/navigation.js";
import { signOut } from "../../auth/config.ts";
import { signInHref } from "../../components/signin/returnPath.ts";

/** Ends the session. `to` stays the page to come back to, also when the next sign-in goes wrong. */
export async function leave(to: string): Promise<void> {
  await signOut({ redirectTo: to, redirect: false });
}

export async function leaveForSignIn(to: string): Promise<void> {
  await leave(to);
  redirect(signInHref(to));
}
