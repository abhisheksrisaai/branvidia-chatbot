import type { AnalysisReport } from "@/contracts/analysis";
export type ScoreCheck = { label: string; points: number | null; possible: number; explanation: string };
/** Versioned application heuristic; missing API values are unknown, never failed. */
export function optimizationScore(report: AnalysisReport) {
  const profile = report.profile;
  const supplied = (label: string, value: string | null, possible: number): ScoreCheck => ({
    label, points: value?.trim() ? possible : null, possible,
    explanation: value?.trim() ? "Provided in the profile snapshot" : "Not supplied in this snapshot; excluded from the score",
  });
  const description = profile.description?.trim();
  const checks: ScoreCheck[] = [
    supplied("Business name", profile.title, 10),
    supplied("Category", profile.category, 15),
    { label: "Description detail", possible: 25, points: description ? description.length >= 80 ? 25 : 12.5 : null, explanation: description ? description.length >= 80 ? "At least 80 characters of description provided" : "A short description is provided; add useful business detail if appropriate" : "Description unavailable; excluded from the score" },
    supplied("Address", profile.address, 15),
    supplied("Website", profile.website, 10),
    supplied("Phone", profile.phone, 10),
    { label: "Opening hours", possible: 15, points: profile.hours.length ? 15 : null, explanation: profile.hours.length ? "Opening hours provided; accuracy still needs owner review" : "Hours unavailable; excluded from the score" },
  ];
  const assessed = checks.filter(check => check.points !== null);
  const possible = assessed.reduce((total, check) => total + check.possible, 0);
  const earned = assessed.reduce((total, check) => total + check.points!, 0);
  return { version: "profile-readiness-v1", value: possible ? Math.round(earned / possible * 100) : null, coverage: possible, checks, explanation: "App-defined profile readiness heuristic: supplied fields receive their listed weight; a description under 80 characters receives half its weight. Unavailable values are excluded. This is not an official Google score, a verification of accuracy, or a ranking prediction." };
}
