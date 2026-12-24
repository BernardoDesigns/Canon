import { describe, expect, it } from "vitest";
import { addressFault, linkSent, problemFrom, signInWays } from "../../components/signin/signin.ts";

describe("the email address", () => {
  it.each(["", "   "])("asks for one when there is none: %j", (typed) => expect(addressFault(typed)).toBe("Enter your email address"));
  it.each(["casey", "casey@larkspur", "casey larkspur@x.example", "a@b@c.example", "a@x.example,b@y.example"])("shows the shape for %s", (typed) =>
    expect(addressFault(typed)).toBe("Enter an address like name@company.com"),
  );
  it.each(["casey@larkspur.example", " casey+canon@mail.larkspur.example "])("takes %j", (typed) => expect(addressFault(typed)).toBe(""));
});

describe("the ways to sign in", () => {
  const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;
  it("offers email only where a link can be sent, which is not in a production build", () => {
    expect(signInWays(env({ NODE_ENV: "development" }))).toEqual({ email: true, github: false });
    expect(signInWays(env({ NODE_ENV: "production" }))).toEqual({ email: false, github: false });
  });
  it("offers GitHub only with both of its keys", () => {
    expect(signInWays(env({ NODE_ENV: "production", AUTH_GITHUB_ID: "id" })).github).toBe(false);
    expect(signInWays(env({ NODE_ENV: "production", AUTH_GITHUB_ID: "id", AUTH_GITHUB_SECRET: "secret" })).github).toBe(true);
  });
});

describe("why signing in stopped", () => {
  it.each([[undefined, undefined], ["AccessDenied", "not_listed"], ["Verification", "old_link"], ["Configuration", "other"], ["OAuthCallbackError", "other"]])("reads %s as %s", (error, problem) =>
    expect(problemFrom(error)).toBe(problem),
  );
});

describe("whether a link went out", () => {
  it.each([
    ["http://localhost:3000/api/auth/verify-request?provider=email&type=email", true],
    ["http://localhost:3000/sign-in?error=Configuration", false],
    ["http://localhost:3000/sign-in?callbackUrl=%2Fverify-request", false],
  ])("reads Auth.js's answer %s", (answer, sent) => expect(linkSent(answer)).toBe(sent));
});
