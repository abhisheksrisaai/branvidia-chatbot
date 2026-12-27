# Phase 7 security and AI-quality acceptance

## Security review

- Guest sessions use signed HttpOnly cookies and server-owned state; a separate guest cannot read or mutate another guest's context.
- Writes require an exact same-origin `Origin`. OAuth uses session-bound state, PKCE S256, one-use pending state, expiry, fixed callback redirects and the single Business Profile scope. Existing tests cover replay, cancellation, missing scope, origin mismatch, profile/account authorization and revoked/expired access.
- Google account/location names are schema-constrained and selected records are revalidated against the authenticated account before profile retrieval. Profile URLs are limited to HTTP(S) without embedded credentials.
- Voice routes use the same guest cookie and origin check, bounded request bodies, supported audio MIME types, timeouts, and per-guest transcription/response limits. Corrected voice text goes through the existing server-owned chat session; the client cannot supply an owner or another business ID.
- Provider and Google errors are sanitized. Application server code does not log raw prompts, provider bodies, credentials, transcripts or review content.
- A credential-shaped-value scan found no matching values in project files. `.env.local` is gitignored and untracked. This scan is a useful check, not a guarantee against every secret format.

## Live AI evaluation

Final local production candidate: `.next-phase7`.

- `npm run test:live`: three real chat turns passed with synthetic business data: five-field discovery, correction, explicit confirmation and an answer without Google.
- `CHAT_SMOKE_BASE_URL=http://127.0.0.1:3100 node tests/live/phase2-browser.mjs`: six real browser/model cases passed: company answers, pricing uncertainty, missing details, quoted prompt injection, discovery and Google opt-out. The browser also clicked the explicit confirmation control. Screenshots and synthetic transcripts are in the Phase 2 evidence files.
- `npm run test:voice-provider` and `npm run test:voice-live`: Nova-3/Aura-1 probe and one production turn through transcription, shared chat inference, speech output, session history and controls passed.
- `PHASE4_BASE_URL=http://127.0.0.1:3100 npm run test:phase4-live`: one real multimodal inference used five fictional reviews and two demo illustration byte arrays; all eight report sections and the fictional-data disclosure rendered.
- The company-answer check found the phrase “one-off projects,” which could imply unsupported one-time billing. The curated knowledge prompt now explicitly prevents this implication, and the six-case live evaluator fails if it reappears. The follow-up run passed.

These checks use short synthetic inputs and a small, coding-agent-reviewed sample. They do not establish broad semantic accuracy, independent grader calibration, or performance across all languages, accents and adversarial files. Workers AI usage is metered.

## Automated results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test` — 97 tests passed.
- `NEXT_DIST_DIR=.next-phase7 npm run build` — passed.
- `NEXT_DIST_DIR=.next-phase7 npm run test:e2e` — 60 desktop/mobile tests passed.

## Blocked acceptance

Google OAuth consent worked in the user's account, but Business Profile listing returned HTTP 429 with zero quota. No approved project or authorized managed profile is available. Live Google read, review/photo analysis, and the complete live Google journey are therefore blocked; the fictional demo does not count as that evidence. No public deployment candidate was created. The final app was tested from the local production build only.
