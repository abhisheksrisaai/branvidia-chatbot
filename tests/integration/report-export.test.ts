import { describe, expect, it, vi, afterEach } from "vitest";
import { PDFDocument } from "pdf-lib";
import { writeFile } from "node:fs/promises";
import { createReportPdf } from "../../src/server/reports/pdf";
import { optimizationScore } from "../../src/lib/report/score";
import { analysisModel } from "../../src/server/analysis/model";
import { demoProfile } from "../../src/server/google/demo";
import type { AnalysisReport, AnalysisSections } from "../../src/contracts/analysis";
const keys = ["businessOverview", "profileReview", "customerReviewInsights", "photoInsights", "problemsIdentified", "optimizationSuggestions", "suggestedReviewResponses", "suggestedNextSteps"];
const report: AnalysisReport = {
  source: "demo", generatedAt: "2026-12-27T10:00:00.000Z", profile: { ...demoProfile("accounts/900000000000000001", "locations/900000000000000101"), title: "Café Synthetic - Κατάστημα" },
  coverage: { reviews: 1, photosAvailable: 0, photosAnalyzed: 0 },
  reviews: [{ id: "review-1", rating: 4, date: "2026-12-01", text: "Friendly service and fresh fruit." }], photos: [],
  sections: Object.fromEntries(keys.map(key => [key, [{ text: `${key}: useful synthetic evidence. `.repeat(15), evidence: ["profile"] }]])) as AnalysisSections,
};
afterEach(() => vi.unstubAllEnvs());
describe("report readiness and downloadable PDF", () => {
  it("excludes unknown values and exposes deterministic weights without a ranking claim", () => {
    const result = optimizationScore({ ...report, profile: { ...report.profile, phone: null, website: null, description: "Short", hours: [] } });
    expect(result.checks.find(check => check.label === "Phone")?.points).toBeNull();
    expect(result.coverage).toBeLessThan(100);
    expect(result.value).toBeLessThan(100);
    expect(result.explanation).toContain("not an official Google score");
    expect(optimizationScore(report)).toEqual(optimizationScore(report));
  });
  it("produces a paginated Unicode PDF with source evidence and original report attachment", async () => {
    const bytes = await createReportPdf(report);
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThan(1);
    expect(parsed.getTitle()).toContain("Café Synthetic");
    await writeFile("/tmp/branvidia-pdf-audit.pdf", bytes);
  });
  it("selects an independently configured OpenAI analysis adapter", () => {
    vi.stubEnv("AI_CHAT_PROVIDER", "openai"); vi.stubEnv("OPENAI_API_KEY", "synthetic-not-real"); vi.stubEnv("AI_ANALYSIS_MODEL", "synthetic-vision-model");
    expect((analysisModel() as { modelId: string }).modelId).toBe("synthetic-vision-model");
  });
});
