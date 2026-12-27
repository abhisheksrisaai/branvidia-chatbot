# Phase 4 demo analysis verification

The Phase 4 report flow is implemented for the visitor's explicitly selected fictional demo profile. The real Google review/photo analysis gate remains blocked: the Google Business Profile API project has zero quota and no authorized managed profile is available. The demo does not replace a failed live request.

## Implemented

- After the visitor confirms all five business details and selects the demo profile, the chat offers a direct **Continue to demo analysis** link.
- The server makes one bounded Cloudflare Workers AI multimodal request using the selected fictional profile, five fictional reviews and two local PNG illustrations. The illustrations are not actual business photos.
- The report renders all eight required sections: Business Overview, Google Business Profile Review, Customer Review Insights, Photo Insights, Problems Identified, AI Optimization Suggestions, Suggested Review Responses and Suggested Next Steps.
- Each finding links to allowed profile, review or illustration evidence IDs. Unknown IDs, malformed/truncated model output, photo findings without image evidence and review-response drafts without exactly one review reference are rejected. Unsupported first-person promises are replaced with a neutral draft, and internal evidence IDs are removed from customer-facing reply text.
- Profile/context changes invalidate the current report. Start, retry and cancellation states are visible. Report content is not sent back to the chat model; chatbot guidance points to the report instead of inventing its findings.
- The app labels the report as fictional and says no real Google profile was accessed. It calls the image sources illustrations rather than customer photos.

## Verification

- `npm test`: 91 tests passed across 9 files, including ownership, cancellation, timeout, stale context/profile, model-output validation and PNG-byte transmission.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `NEXT_DIST_DIR=.next-phase4 npm run build`: optimized production build passed while leaving the user's existing development server intact.
- `PLAYWRIGHT_EXTERNAL_SERVER=1 npx playwright test`: 52 desktop/mobile browser tests passed against that production build.
- `PHASE4_BASE_URL=http://127.0.0.1:3100 npm run test:phase4-live`: a real production API journey selected the demo profile, sent both illustration byte arrays to Cloudflare Workers AI, generated all eight sections, and rendered the report in Chromium with all section headings and the fictional-data disclosure visible.

The live output was reviewed for whether profile/review/image statements matched the supplied sample and whether drafted replies made unsupported promises. The first live output proposed claims that the business was already updating its information; that defect led to an explicit prompt rule and a deterministic neutral-draft guard. A subsequent production run passed the promise and citation-ID checks. This is a small sample review, not an independent panel or comprehensive semantic evaluation. It cannot prove that every generated claim is correct.

## Limits

- No real Google reviews, profile photos or live Business Profile data were analyzed. Google listing access remains blocked by API quota/approval and profile authorization prerequisites.
- The two images are drawn synthetic illustrations, so their observations are not evidence about real business photography or Google's photo categories.
- Analysis jobs/reports live in bounded in-memory, single-process storage and disappear on process restart. Durable saved reports and multi-instance persistence are not implemented.
- The completed Phase 4 demo gate verifies the permitted demonstration path, not the plan's real-business review/photo acceptance gate. Voice agent work and later cumulative verification remain.
