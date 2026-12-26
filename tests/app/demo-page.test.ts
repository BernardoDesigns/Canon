/**
 * The Ask page in demo mode (docs/specs/s4b-1c-demo-page.md): which page shows, and
 * what a question that gets no answer says in the demo. What it looks like and does
 * in a browser is checked by tests/storybook/demo-page.spec.ts.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** Who is signed in. Auth.js itself can't load here, and the page only reads the session. */
const session = vi.hoisted(() => ({ user: null as { email: string } | null }));
vi.mock("../../auth/config.ts", () => ({ auth: async () => (session.user ? { user: session.user } : null) }));

import Page from "../../app/[tenant]/ask/page.tsx";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import { demoFailureOf } from "../../components/ask/demo.ts";
import { DemoLive } from "../../components/ask/DemoLive.tsx";
import { failureOf, outcomeOf } from "../../components/ask/outcome.ts";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { NeedsDocuments } from "../../components/documents/NeedsDocuments.tsx";
import type { Result } from "../../lib/kb/client.ts";
import type { Answer, ApiError } from "../../lib/kb/types.ts";

const AT = 1_000;
const ENDED = "The demo has ended. Reload the page.";
const failed = (status: number, state: string): Result<Answer> => ({
  ok: false,
  status,
  state: state as ApiError["state"],
  error: "Sign in to use live answers.",
});

describe("a question in demo mode that gets no answer", () => {
  it("signed out, not on the list or limit reached says the demo has ended, and never passes the API's words on", () => {
    for (const [status, state] of [[401, "signed_out"], [403, "not_allowed"], [429, "limit_reached"]] as const) {
      const { failure } = outcomeOf(failed(status, state), AT, demoFailureOf);
      expect(failure, state).toEqual({ why: ENDED, canAskAgain: false, at: AT, waitSeconds: 0, ended: true });
    }
  });

  it("every other failure says what it says outside the demo", () => {
    const replies = [null, failed(502, "server_error"), { ...failed(429, "rate_limited"), retry_after_seconds: 42 }, failed(404, "not_found")];
    for (const reply of replies) expect(demoFailureOf(reply, AT)).toEqual(failureOf(reply, AT));
  });

  it("outside the demo, the same replies keep the API's own words", () => {
    expect(outcomeOf(failed(401, "signed_out"), AT).failure).toMatchObject({ why: "Sign in to use live answers.", canAskAgain: false });
    expect(outcomeOf(failed(401, "signed_out"), AT).failure?.ended).toBeUndefined();
  });
});

describe("the Ask page", () => {
  const saved = process.env.DEMO_MODE;
  afterEach(() => {
    session.user = null;
    delete process.env.DEMO_LIVE;
    if (saved === undefined) delete process.env.DEMO_MODE;
    else process.env.DEMO_MODE = saved;
  });
  const open = (tenant: string) => Page({ params: Promise.resolve({ tenant }) });

  it("outside demo mode is the question box, once there are documents, keyed by company so that switching starts it over", async () => {
    delete process.env.DEMO_MODE;
    const outer = await open("halden-goods");
    const page = outer.props.children;
    expect(outer.type).toBe(NeedsDocuments);
    expect(page.type).toBe(LiveAsk);
    expect(outer.key).toBe("halden-goods");
    expect(page.props).toMatchObject({ company: { id: "halden-goods", name: "Halden Goods" }, today: new Date().toISOString().slice(0, 10) });
  });

  it("outside demo mode opens on the sign-in panel for nobody, and on the box for someone with a session", async () => {
    delete process.env.DEMO_MODE;
    expect((await open("halden-goods")).props.children.props.signedIn).toBe(false);
    session.user = { email: "person@example.com" };
    expect((await open("halden-goods")).props.children.props.signedIn).toBe(true);
  });

  it("in read-only demo mode never reads the session, and asks nobody to sign in", async () => {
    process.env.DEMO_MODE = "readonly";
    const page = (await open("halden-goods")).props.children;
    expect(page.type).toBe(DemoAsk);
    expect(page.props).not.toHaveProperty("signedIn");
  });

  it("in read-only demo mode shows the recorded questions, with every company and today's date in UTC", async () => {
    process.env.DEMO_MODE = "readonly";
    const outer = await open("brightwater-labs");
    const page = outer.props.children;
    expect([outer.type, outer.key]).toEqual([NeedsDocuments, "brightwater-labs"]);
    expect(page.type).toBe(DemoAsk);
    expect(page.props.company).toEqual({ id: "brightwater-labs", name: "Brightwater Labs" });
    expect(page.props.companies.map(({ id }: { id: string }) => id)).toEqual(["halden-goods", "brightwater-labs", "mine"]);
    expect(page.props.today).toBe(new Date().toISOString().slice(0, 10));
  });

  it("in the demo with live questions on is the page to ask on, and still never reads the session", async () => {
    Object.assign(process.env, { DEMO_MODE: "readonly", DEMO_LIVE: "on" });
    const page = (await open("brightwater-labs")).props.children;
    expect(page.type).toBe(DemoLive);
    expect(page.props).not.toHaveProperty("signedIn");
    expect(page.props.company).toEqual({ id: "brightwater-labs", name: "Brightwater Labs" });
    expect(page.props.companies).toHaveLength(3);
  });
});
