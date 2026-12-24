"use client";
/** The Evals page at its address. A person's own company has no test questions, so it says so and leads to `example`, a company that has. */
import { useSearchParams } from "next/navigation.js";
import { EmptyState } from "../shell/EmptyState.tsx";
import { OWN_COMPANY, sectionHref, SECTIONS } from "../shell/sections.ts";
import { StepLinks } from "../shell/StepLinks.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { placeOf } from "./evals.ts";
import { EvalsPage } from "./EvalsPage.tsx";

const SECTION = SECTIONS.find((s) => s.id === "evals")!;
const NO_SCORES = "The test questions are about the two example companies, so there are no scores for your own documents.";

export function EvalsRoute({ company, example }: { company: TenantOption; example: TenantOption }) {
  const at = useSearchParams();
  if (company.id === OWN_COMPANY) return <EmptyState section={SECTION} tenantName={company.name} note={NO_SCORES} action={{ label: "See an example company's scores", href: sectionHref(example.id, "evals") }} />;
  return <StepLinks><EvalsPage company={company} {...placeOf(new URLSearchParams(at))} /></StepLinks>;
}
