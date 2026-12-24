import { unstable_rethrow } from "next/navigation.js";

/** Runs a button's action. Going to another page is how some of them end, so that is let through and not a failure. */
export async function attempt(action: () => Promise<void>, failed: () => void): Promise<void> {
  try {
    await action();
  } catch (error) {
    unstable_rethrow(error);
    failed();
  }
}
