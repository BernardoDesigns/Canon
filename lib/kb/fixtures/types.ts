/** Shape of the data in lib/kb/fixtures/<tenant>.ts. Type-only. */
import type { Decision, DemoEntry, EvalRun, EvalRunSummary, OpenQuestion, TenantIndex } from "../types.ts";

export interface TenantFixture {
  _about: string;
  built: string;
  tenant: { id: string; name: string };
  index: TenantIndex;
  /** What the documents leave open, as the questions route sends it. */
  questions: OpenQuestion[];
  /** Recorded live answers for this tenant, copied from demo/responses.json. */
  answers: DemoEntry[];
  /** Every eval run for this tenant, newest first, without per-question results. */
  evalRuns: EvalRunSummary[];
  /** The latest live eval run, in full. */
  latestRun: EvalRun;
  /** The live eval runs before it, newest first. Every question's result, and what a wrong one read and quoted. */
  olderRuns: EvalRun[];
  /** Sample review decisions on real pages. Not real decisions. */
  decisions: Decision[];
}
