"use client";
/** The Evals page at its address. */
import { useSearchParams } from "next/navigation.js";
import { StepLinks } from "../shell/StepLinks.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { placeOf } from "./evals.ts";
import { EvalsPage } from "./EvalsPage.tsx";

export function EvalsRoute({ company }: { company: TenantOption }) {
  return <StepLinks><EvalsPage company={company} {...placeOf(new URLSearchParams(useSearchParams()))} /></StepLinks>;
}
