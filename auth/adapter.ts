import { randomUUID } from "node:crypto";
import type { Adapter, AdapterAccount, AdapterUser, VerificationToken } from "next-auth/adapters";
import type { Store } from "./store.ts";

/**
 * The Auth.js adapter on top of the gate's Store. Email sign-in needs somewhere to
 * keep one-time tokens and the users they create. Sessions are JWTs, so no session
 * methods are needed.
 */
export function storeAdapter(store: Store): Adapter {
  const userKey = (id: string) => `auth:user:${id}`;
  const emailKey = (email: string) => `auth:email:${email.toLowerCase()}`;
  const accountKey = (a: Pick<AdapterAccount, "provider" | "providerAccountId">) => `auth:account:${a.provider}:${a.providerAccountId}`;
  const tokenKey = (identifier: string, token: string) => `auth:token:${identifier.toLowerCase()}:${token}`;
  const getUser = async (id: string) => store.get<AdapterUser>(userKey(id)).then((u) => (u ? revive(u) : null));

  return {
    async createUser(user) {
      const created: AdapterUser = { ...user, id: randomUUID() };
      await store.set(userKey(created.id), created);
      await store.set(emailKey(created.email), created.id);
      return created;
    },
    getUser,
    async getUserByEmail(email) {
      const id = await store.get<string>(emailKey(email));
      return id ? getUser(id) : null;
    },
    async getUserByAccount(account) {
      const id = await store.get<string>(accountKey(account));
      return id ? getUser(id) : null;
    },
    async updateUser(user) {
      const current = await getUser(user.id);
      if (!current) throw new Error(`No user ${user.id}`);
      const next = { ...current, ...user };
      await store.set(userKey(next.id), next);
      if (next.email !== current.email) {
        await store.del(emailKey(current.email));
        await store.set(emailKey(next.email), next.id);
      }
      return next;
    },
    async linkAccount(account) {
      await store.set(accountKey(account), account.userId);
      return account;
    },
    async createVerificationToken(token) {
      await store.set(tokenKey(token.identifier, token.token), token, Math.max(1, token.expires.getTime() - Date.now()));
      return token;
    },
    async useVerificationToken({ identifier, token }) {
      const key = tokenKey(identifier, token);
      const found = await store.get<VerificationToken>(key);
      if (!found) return null;
      await store.del(key); // one use only
      return { ...found, expires: new Date(found.expires) };
    },
  };
}

/** Dates come back from JSON as strings. */
function revive(u: AdapterUser): AdapterUser {
  return { ...u, emailVerified: u.emailVerified ? new Date(u.emailVerified) : null };
}
