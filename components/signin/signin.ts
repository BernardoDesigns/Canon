/** What the sign-in pages say and decide (docs/specs/login-pages.md). No React, nothing from the server. */

type Words = { title: string; text: string; action: string };

export const OTHER: Words = {
  title: "Signing in didn't work",
  text: "Try again. If it keeps happening, tell the person who invited you.",
  action: "Try again",
};
