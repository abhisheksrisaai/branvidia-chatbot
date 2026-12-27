import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { demoProfile } from "../../src/server/google/demo";
import { generateDemoSections, generateGoogleSections, validateSections } from "../../src/server/analysis/model";

const sections = {
  businessOverview: [{ text: "Fictional business", evidence: ["profile"] }],
  profileReview: [{ text: "Sample", evidence: ["profile"] }],
  customerReviewInsights: [{ text: "Sample", evidence: ["review-1"] }],
  photoInsights: [{ text: "Illustration", evidence: ["photo-1"] }],
  problemsIdentified: [{ text: "Sample", evidence: ["review-2"] }],
  optimizationSuggestions: [{ text: "Sample", evidence: ["review-2"] }],
  suggestedReviewResponses: [{ text: "Draft", evidence: ["review-1"] }],
  suggestedNextSteps: [{ text: "Sample", evidence: ["profile"] }],
};
const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined }, outputTokens: { total: 10, text: 10, reasoning: undefined } };
const profile = demoProfile("accounts/900000000000000001", "locations/900000000000000101");
function model(text: string, finish: "stop" | "length" = "stop") {
  return new MockLanguageModelV4({ doGenerate: async () => ({ content: [{ type: "text", text }], finishReason: { unified: finish, raw: undefined }, usage, warnings: [] }) });
}

describe("demo analysis model boundary", () => {
  it("actually sends both PNG bytes and fictional reviews to the model", async () => {
    const fake = model(JSON.stringify(sections));
    expect(await generateDemoSections(profile, new AbortController().signal, fake)).toEqual(sections);
    const prompt = fake.doGenerateCalls[0].prompt;
    const user = prompt.find(item => item.role === "user");
    expect(user?.role).toBe("user");
    if (user?.role !== "user") throw new Error("missing user input");
    const images = user.content.filter(item => item.type === "file");
    expect(images).toHaveLength(2);
    for (const image of images) {
      if (image.type !== "file") throw new Error("missing image");
      expect(image.mediaType).toBe("image/png");
      expect(image.data.type).toBe("data");
      if (image.data.type !== "data") throw new Error("image bytes missing");
      expect(image.data.data).toBeInstanceOf(Uint8Array);
      expect((image.data.data as Uint8Array).length).toBeGreaterThan(100);
    }
    expect(JSON.stringify(user.content.filter(item => item.type === "text"))).toContain("review-1");
  });
  it("rejects invalid, incomplete, invented, and mismatched references", async () => {
    expect(() => validateSections({ ...sections, photoInsights: [{ text: "Wrong", evidence: ["photo-99"] }] })).toThrow();
    expect(() => validateSections({ ...sections, photoInsights: [{ text: "Wrong", evidence: ["profile"] }] })).toThrow();
    expect(() => validateSections({ ...sections, suggestedReviewResponses: [{ text: "Wrong", evidence: ["review-1", "review-2"] }] })).toThrow();
    await expect(generateDemoSections(profile, new AbortController().signal, model("not json"))).rejects.toThrow();
    await expect(generateDemoSections(profile, new AbortController().signal, model(JSON.stringify(sections), "length"))).rejects.toThrow("Incomplete analysis");
  });
  it("removes unsupported promises from suggested response drafts", () => {
    const unsafe = { ...sections, suggestedReviewResponses: [{ text: "We are updating our online information now and will fix this soon.", evidence: ["review-3"] }] };
    expect(validateSections(unsafe).suggestedReviewResponses[0].text).toBe(
      "Thank you for sharing this feedback. We appreciate you bringing it to our attention.",
    );
  });
  it("keeps evidence IDs out of customer-facing reply text", () => {
    const marked = { ...sections, suggestedReviewResponses: [{ text: "Thank you for the feedback (review-3).", evidence: ["review-3"] }] };
    expect(validateSections(marked).suggestedReviewResponses[0].text).toBe("Thank you for the feedback.");
  });
});

it("returns explicit unavailable findings for missing live reviews/images", async () => {
  const empty = Object.fromEntries(Object.keys(sections).map(key => [key, [{ text: "No evidence available", evidence: ["profile"] }]]));
  const output = await generateGoogleSections({ ...profile, source: "google" }, { reviews: [], photos: [], reviewsComplete: false, mediaComplete: false, warnings: ["Quota unavailable"], collectedAt: "2026-12-27" }, new AbortController().signal, model(JSON.stringify(empty)));
  expect(output.customerReviewInsights[0].text).toContain("cannot be assessed"); expect(output.suggestedReviewResponses[0].text).toContain("unavailable"); expect(output.photoInsights[0].text).toContain("No photo pixels");
});
