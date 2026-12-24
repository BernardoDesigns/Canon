import { cookies } from "next/headers.js";
import { returnPath } from "../../components/signin/returnPath.ts";

export type Search = Promise<Record<string, string | string[] | undefined>>;

/** The page someone was heading for: the one in the address, or the one Auth.js kept in its cookie, which has its longer name on https. */
export async function goingTo(asked: string | string[] | undefined): Promise<string> {
  const jar = await cookies();
  const kept = jar.get("__Secure-authjs.callback-url") ?? jar.get("authjs.callback-url");
  return returnPath([asked].flat()[0] ?? kept?.value);
}
