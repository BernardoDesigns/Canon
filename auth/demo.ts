import type { NextAuthResult } from "next-auth";

const notFound = async () => new Response("Not found", { status: 404 });

/**
 * Stands in for Auth.js in the read-only demo (docs/specs/demo-link.md): nobody is
 * signed in, nobody can sign in, and no secret is needed. Every address under
 * /api/auth/ is "not found", and the sign-in pages' buttons do nothing.
 */
export const closedAuth = {
  handlers: { GET: notFound, POST: notFound },
  auth: async () => null,
  signIn: async () => undefined,
  signOut: async () => undefined,
} as unknown as NextAuthResult;
