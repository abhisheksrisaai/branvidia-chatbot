import { describe, it, expect } from "vitest";
import { currentWorkflowStep } from "../../src/features/analysis/workflow";
import { emptyBusinessContext } from "../../src/contracts/chat";
import type { AnalysisState } from "../../src/contracts/analysis";
import { demoProfile } from "../../src/server/google/demo";
const idle: AnalysisState = { status: "idle", stage: null, report: null };
const fields = {
  businessName: "Shop",
  category: "Retail",
  offer: "Fruit",
  audience: "Families",
  goals: "Enquiries",
  version: 1,
  confirmed: false,
};
describe("server-derived workflow", () => {
  it("never advances unconfirmed details based on Google or report state", () => {
    expect(currentWorkflowStep(emptyBusinessContext(), null, idle)).toBe(0);
    expect(currentWorkflowStep(fields, null, idle)).toBe(1);
  });
  it("distinguishes optional connection, selection and actual running stage", () => {
    const context = { ...fields, confirmed: true };
    expect(currentWorkflowStep(context, null, idle)).toBe(2);
    expect(
      currentWorkflowStep(
        context,
        {
          configured: true,
          consent: "accepted",
          connection: "connected",
          selectedProfile: null,
        },
        idle,
      ),
    ).toBe(3);
    expect(
      currentWorkflowStep(
        context,
        {
          configured: true,
          consent: "accepted",
          connection: "demo",
          selectedProfile: demoProfile(
            "accounts/900000000000000001",
            "locations/900000000000000101",
          ),
        },
        { ...idle, status: "running", stage: "reviews" },
      ),
    ).toBe(4);
  });
});
