"use client";
/** Whether this is the read-only demo, for the parts of "Your company" that are different there (docs/specs/demo-samples.md). */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { onSamplesAdded, samplesAdded } from "../documents/demo.ts";

const Demo = createContext(false);

export function DemoProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return <Demo.Provider value={on}>{children}</Demo.Provider>;
}

export const useIsDemo = () => useContext(Demo);

/** Whether this visitor has added the sample documents. Always false outside the demo. */
export function useSamplesAdded(): boolean {
  const added = useSyncExternalStore(onSamplesAdded, samplesAdded, () => false);
  return useIsDemo() && added;
}
