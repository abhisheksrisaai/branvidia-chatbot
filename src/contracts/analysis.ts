import type { GoogleProfile } from "./google";

export type AnalysisFinding = { text: string; evidence: string[] };
export type AnalysisSections = {
  businessOverview: AnalysisFinding[];
  profileReview: AnalysisFinding[];
  customerReviewInsights: AnalysisFinding[];
  photoInsights: AnalysisFinding[];
  problemsIdentified: AnalysisFinding[];
  optimizationSuggestions: AnalysisFinding[];
  suggestedReviewResponses: AnalysisFinding[];
  suggestedNextSteps: AnalysisFinding[];
};
export type AnalysisReport = {
  id?: string;
  source: "demo" | "google";
  profile: GoogleProfile;
  generatedAt: string;
  coverage: {
    reviews: number;
    photosAvailable: number;
    photosAnalyzed: number;
    reviewsComplete?: boolean;
    mediaComplete?: boolean;
    collectedAt?: string;
    warnings?: string[];
  };
  reviews: { id: string; rating: number; text: string; date: string }[];
  photos: { id: string; caption: string; url: string }[];
  sections: AnalysisSections;
};
export type AnalysisState = {
  startedAt?: string;
  status: "idle" | "running" | "complete" | "failed" | "cancelled";
  stage: "queued" | "profile" | "reviews" | "photos" | "report" | null;
  report: AnalysisReport | null;
  error?: string;
};

export type AnalysisHistoryItem = {
  id: string;
  source: "demo" | "google";
  title: string;
  accountName: string;
  locationName: string;
  generatedAt: string;
};
export type AnalysisBusinessSummary = {
  key: string;
  source: "demo" | "google";
  title: string;
  accountName: string;
  locationName: string;
  reportCount: number;
  latestGeneratedAt: string;
  latestReportId: string;
};
export type AnalysisHistoryResponse = {
  reports: AnalysisHistoryItem[];
  businesses: AnalysisBusinessSummary[];
  total: number;
  offset: number;
  limit: number;
};
