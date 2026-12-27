import { describe, expect, it } from "vitest";
import { discoveryPrompt } from "../../src/server/chat/prompt";
import { emptyBusinessContext } from "../../src/contracts/chat";
describe("current analysis workflow guidance", () => {
  it("supports live analysis while keeping demo findings separate and unseen report text private", () => {
    const prompt = discoveryPrompt(emptyBusinessContext(), { configured: true, connection: "connected", profileSelected: true, profileSource: "google" }, { status: "complete" });
    expect(prompt).not.toContain("review/photo analysis is unavailable");
    expect(prompt).toContain("Continue to Google analysis");
    expect(prompt).toContain("Never imply a demo report covers a real Google profile");
    expect(prompt).toContain("never claim personally to have inspected reviews/photos");
  });
});
