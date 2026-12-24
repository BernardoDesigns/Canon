import { mockProvider } from "./mock.ts";
import type { ModelProvider, StructuredProvider } from "./types.ts";

/**
 * Mock mode is the default (plan 7.1): no key, tests, Storybook or CANON_MOCK=1
 * all mean the mock provider, which never touches the network.
 */
export function isMockMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "test" || Boolean(env.STORYBOOK) || env.CANON_MOCK === "1" || !env.ANTHROPIC_API_KEY || Boolean(env.VITEST);
}

export async function getProvider(env: NodeJS.ProcessEnv = process.env): Promise<ModelProvider> {
  if (isMockMode(env)) return mockProvider;
  const { anthropicProvider } = await import("./anthropic.ts");
  return anthropicProvider;
}

/** The same choice, for requests that bring their own reply shape. */
export async function getStructuredProvider(env: NodeJS.ProcessEnv = process.env): Promise<StructuredProvider> {
  if (isMockMode(env)) return mockProvider;
  const { anthropicProvider } = await import("./anthropic.ts");
  return anthropicProvider;
}

export { mockProvider };
export type { ModelProvider };
