# Localhost audit remediation

Source: the user-supplied Branvidia-Localhost-Audit-Report.md (27 December 2026). Deployment remains outside this work. Current local candidate: .next-audit-fixes, served at http://localhost:3000.

| Audit defect | Resolution |
| --- | --- |
| 1. No optimization score | Added a deterministic profile readiness score, assessed coverage, explicit weights and unknown-field exclusions. It is an app heuristic, not Google's score or a ranking prediction. |
| 2. Descriptive photo insights | Prompts request three findings: observed relevance, concrete improvement and an owner-verified photo/content opportunity. The report also has a practical owner photo checklist. A limited sample never proves absence across the whole listing. |
| 3. Stale homepage copy | Replaced planned/unavailable language with the implemented analysis flow. |
| 4. Stale prompt and missing live link | Chat guidance now handles both report sources accurately, without inventing unseen findings; selected live profiles have a Continue to Google analysis link. |
| 5. Literal markdown | Added safe bold, inline code, lists and HTTP(S) links in shared widget/workspace messages. React escapes HTML; unsafe and credential-bearing links do not become active links. |
| 6. Missing history and print-only PDF | Added up to 50 immutable guest-owned report versions, pagination, open/delete and business grouping. Direct branded PDF download includes eight sections, score, evidence text and exact report.json attachment. Browser print remains available. |
| 7. Mobile floating overlap | Disabled Next's development indicator, the lower-left N control visible in the audit evidence. Production preview has no development overlay. |
| 8. Dead/misleading code | Removed unused Modal and obsolete capabilities flags; retained live interface limits. |
| 9. Stale profile preview note | Preview now directs users to report status without falsely saying analysis has never run. |

The additional business-dashboard bonus is included through saved report groups. The provider coupling noted by the audit is addressed: analysis follows the selected provider and accepts AI_ANALYSIS_MODEL. Cloudflare was tested with real inference; OpenAI adapter selection is verified synthetically, with no funded OpenAI credential available for live acceptance.

## Verification

- TypeScript, lint and production build passed.
- 127 unit/integration tests passed, including history ownership/immutability/deletion, API origin checks, guest expiry refresh, score/PDF/provider behavior, safe formatting and current prompt guidance.
- 66 production desktop/mobile browser tests passed, including archive access without a current selected profile, PDF download, deletion, score display, safe photo display, responsive/accessibility checks and the Google analysis link.
- One actual multimodal demo inference produced three image findings. The resulting real PDF downloaded, parsed and rendered on all three pages; eight sections and source labels were present, with the exact report snapshot attached. Font-format and header clipping issues found during visual review were fixed before the final export.
- Actual production-process restart restored context, selected profile, current report and saved-history list/detail. A second guest received404 for the saved report. Disconnect cleared the current report; Google-source history cleanup is covered synthetically.
- Real three-turn chat smoke passed (five fields, correction, explicit confirmation, optional Google). Real synthetic-audio voice turn passed through transcription/shared chat/speech; no physical microphone opened.
- The source-only archive installed offline in a separate temporary directory without .env.local, passed lint and127 tests, and built successfully. Local runtime databases, keys, build outputs and dependencies were excluded.

## Delivery and remaining external checks

Run node src/tooling/generate-local-keys.mjs to fill missing local encryption keys without printing or rotating existing keys. Existing local storage keys are reused. README includes this command, storage requirements and demo steps. python3 src/tooling/package-submission.py creates the allowlisted source archive; it rejects secret values in the example environment file. It is safer than zipping the workspace. No git commit, remote push or public deployment was performed.

Real Google profile/review/media acceptance remains blocked by the previously measured quota0/API approval dependency and the lack of an authorized managed profile. No fixtures establish live entitlement. An approved project/profile is still needed to exercise actual Google responses, media URLs and the complete real-business report flow. Physical microphone behavior, hosted callback and public runtime checks are separate remaining checks. Hosting requires one Node26 process with a persistent local disk.

Saved versions are snapshots; rerun analysis for expanded AI photo recommendations rather than rewriting old reports. The dashboard/history belongs to the signed guest session and its inactivity expiry, not a permanent cross-device account. Direct PDF exports include text and photo captions rather than fetched external image pixels. Unsupported font characters use visible Unicode code-point notation; the attached JSON retains exact original text, and browser print remains an alternative.
