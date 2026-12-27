import type { BusinessContext } from "@/contracts/chat";
import type { GoogleStatus } from "@/contracts/google";
import type { AnalysisState } from "@/contracts/analysis";
export const workflowSteps = [
  "Understand your business",
  "Confirm details",
  "Connect (optional)",
  "Choose profile",
  "Analyzing",
  "Report ready",
];
export function currentWorkflowStep(
  context: BusinessContext,
  google: GoogleStatus | null,
  analysis: AnalysisState,
) {
  const complete = Object.values({
    name: context.businessName,
    category: context.category,
    offer: context.offer,
    audience: context.audience,
    goals: context.goals,
  }).every((value) => value.trim());
  if (!complete) return 0;
  if (!context.confirmed) return 1;
  if (!google?.selectedProfile)
    return ["connected", "demo"].includes(google?.connection || "") ? 3 : 2;
  if (analysis.status === "complete" && analysis.report) return 5;
  return 4;
}
