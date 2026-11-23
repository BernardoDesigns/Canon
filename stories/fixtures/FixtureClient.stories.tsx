/**
 * Proves the fixture seam end to end: a small probe reads eval runs through
 * useKbClient(), and each story picks a tenant and scenario. Not a product
 * screen; the real eval view comes in Phase 3 (S6).
 */
import { InlineLoading, InlineNotification, StructuredListBody, StructuredListCell, StructuredListHead, StructuredListRow, StructuredListWrapper } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState } from "react";
import { useKbClient } from "../../components/providers/KbClientProvider.tsx";
import type { Result } from "../../lib/kb/client.ts";
import type { EvalRunSummary } from "../../lib/kb/types.ts";
import type { KbParameters } from "../../.storybook/preview.tsx";

function EvalRunsProbe() {
  const kb = useKbClient();
  const [result, setResult] = useState<Result<EvalRunSummary[]> | null>(null);
  useEffect(() => {
    let live = true;
    kb.evalRuns().then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [kb]);

  if (!result) return <InlineLoading description="Loading eval runs" />;
  if (!result.ok) return <InlineNotification kind="error" title="Couldn't load eval runs" subtitle={result.error} hideCloseButton lowContrast />;
  if (result.data.length === 0) return <p style={{ color: "var(--canon-color-text-muted)" }}>No eval runs yet.</p>;
  return (
    <StructuredListWrapper aria-label="Eval runs">
      <StructuredListHead>
        <StructuredListRow head>
          <StructuredListCell head>Started</StructuredListCell>
          <StructuredListCell head>Provider</StructuredListCell>
          <StructuredListCell head>Passed</StructuredListCell>
        </StructuredListRow>
      </StructuredListHead>
      <StructuredListBody>
        {result.data.map((r) => (
          <StructuredListRow key={r.id}>
            <StructuredListCell>{r.started.slice(0, 16).replace("T", " ")}</StructuredListCell>
            <StructuredListCell>{r.provider}</StructuredListCell>
            <StructuredListCell>
              {r.summary.passed} of {r.summary.total}
            </StructuredListCell>
          </StructuredListRow>
        ))}
      </StructuredListBody>
    </StructuredListWrapper>
  );
}

const meta: Meta = {
  title: "Fixtures/Eval runs probe",
  component: EvalRunsProbe,
  decorators: [
    (Story) => (
      <div style={{ background: "var(--canon-color-page)", color: "var(--canon-color-text)", padding: "var(--canon-space-page-padding)" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof EvalRunsProbe>;
const kb = (p: KbParameters) => ({ kb: p });

export const HaldenOk: Story = { parameters: kb({ tenant: "halden-goods", scenario: "ok" }) };
export const BrightwaterOk: Story = { parameters: kb({ tenant: "brightwater-labs", scenario: "ok" }) };
export const Loading: Story = { parameters: kb({ scenario: "loading" }) };
export const Error: Story = { parameters: kb({ scenario: "error" }) };
export const Empty: Story = { parameters: kb({ scenario: "empty" }) };
