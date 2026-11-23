/** Shape of the data in lib/kb/fixtures/<tenant>.ts. Type-only. */
import type { Decision, DemoEntry, EvalRun, EvalRunSummary, TenantIndex } from "../types.ts";

export interface TenantFixture {
  _about: string;
  built: string;
  tenant: { id: string; name: string };
  index: TenantIndex;
  /** Recorded live answers for this tenant, copied from demo/responses.json. */
  answers: DemoEntry[];
  /** Every eval run for this tenant, newest first, without per-question results. */
  evalRuns: EvalRunSummary[];
  /** The latest live eval run, in full. */
  latestRun: EvalRun;
  /** Sample review decisions on real pages. Not real decisions. */
  decisions: Decision[];
}
