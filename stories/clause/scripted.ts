/**
 * What the clause stories share: the fixtures' own client, except for how it answers a clause. `replies` is what loading the
 * clause gets, in order, before the recorded clause. Not a story file, so Storybook does not list it.
 */
import type { KbClient } from "../../lib/kb/client.ts";
import { fixtureClient } from "../../lib/kb/fixtures/index.ts";
import type { ApiError, ClauseView } from "../../lib/kb/types.ts";

const LATE_MS = 1000;

type ApiFailure = { status: number } & ApiError;
export type Reply = ApiFailure | "nothing yet" | "late";
export const SERVER_ERROR: ApiFailure = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
export const RATE_LIMITED: ApiFailure = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
export const SIGNED_OUT: ApiFailure = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
export const NOT_ALLOWED: ApiFailure = { status: 403, state: "not_allowed", error: "This account isn't on the list for live answers." };

export type Scripted = {
  tenant: string;
  replies: Reply[];
  /** Changes the clause the fixtures send, to make one the data doesn't hold. */
  edit?: (view: ClauseView) => ClauseView;
};

export function scriptedClient({ tenant, replies, edit }: Scripted): KbClient {
  const recorded = fixtureClient(tenant);
  const left = [...replies];
  return {
    ...recorded,
    clause: async (name) => {
      const reply = left.shift();
      if (reply === "nothing yet") return new Promise(() => {});
      if (reply && reply !== "late") return { ok: false, ...reply };
      if (reply === "late") await new Promise((resolve) => setTimeout(resolve, LATE_MS));
      const result = await recorded.clause(name);
      return edit && result.ok ? { ok: true, data: edit(result.data) } : result;
    },
  };
}
