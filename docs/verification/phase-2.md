# Phase 2 — implementation verified; live acceptance BLOCKED

26 December 2026. Phase 3 has not started. No real model call, purchase, billing change, Google authorization or public deployment was performed.

## Outcome

The website opens the actual chat interface directly. Optional expansion preserves the conversation, draft and business context. The server uses the real direct OpenAI adapter through AI SDK, with validated extraction tools and an explicit business review/confirmation step. Chat remains available independently of Google. Official Branvidia wordmark, verified violet and locally hosted Plus Jakarta Sans display typography are integrated into an original layout.

**This is not yet a live-accepted chatbot.** The user clarified they have ChatGPT Plus, not a funded API credential. No `OPENAI_API_KEY` is configured. The application truthfully disables sending until configured and never uses canned production answers. OpenAI's [Plus documentation](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus) separates API usage, and [credit-benefit eligibility](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions) excludes Plus. Their account's independent API balance was not accessed.

## Tested source and tools

No implementation commit was created. SHA-256 fingerprint over sorted paths and contents of `src/`, `tests/`, package manifests, Next/PostCSS/Playwright/Vitest configuration and the official wordmark/manifest:

`0f6ec463aff2654414f7459a81b98d50a5fdf2f7f19f95259f81ee09eacf0cb0`

Node 26.13.1 / npm 11.20.0; Next 16.5.3 / React 19.3.1; AI SDK 7.1.20; direct OpenAI adapter and exact dependencies are in the lockfile. Proposed runtime model: `gpt-6-luna`, current official model documentation verified; account entitlement remains unverified. Chromium desktop plus iPhone 13 viewport emulation; no physical mobile/Safari claim.

| Command/check                             | Result                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `npm ci`                                  | PASS; clean final lockfile installation; audit reports zero vulnerabilities          |
| `npm run lint`                            | PASS; zero warnings/errors                                                           |
| `npm run typecheck`                       | PASS                                                                                 |
| `npm test`                                | PASS: 22 cases across configuration, store/security and SDK service integration      |
| `npm run build`                           | PASS: optimized production build, static website/workspace plus dynamic API routes   |
| `npm run test:e2e`                        | PASS: 34 cases, final run 5.4 seconds                                                |
| `npm run test:live`                       | BLOCKED as expected (exit 2): no configured key; zero model calls                    |
| Real inference / model-quality acceptance | BLOCKED: no funded API credential; synthetic tests do not establish response quality |
| Live Google and voice                     | Outside Phase 2; not implemented or tested                                           |

The installation emitted upstream ESLint deprecation and optional `fsevents` script notices; lint itself passed with zero warnings. No additional install-script approval was required for the verified application.

## What deterministic tests prove

The browser suite includes 10 actual production-route checks (five scenarios repeated in both projects) and 24 UI cases using explicit test-only network interception. The SDK integration tests inject AI SDK's synthetic model at the service boundary; there is no production mock adapter or fallback.

- Website → immediate chat → optional expansion, messages and draft preserved across views.
- Enter-to-send, labelled composer, cancel/stop controls and duplicate-send guard. Shift+Enter is implemented for multiline editing but was not separately exercised.
- Five business fields proposed, reviewed, corrected and confirmed. Rejected stale saves preserve edits, explain recovery, allow cancellation and restore focus. Captured versions protect against overwriting changed context.
- Optional Google skip preserves ordinary assistance; Google authorization is not simulated.
- Provider failure, rate-limit classification, malformed tool output, timeout, aborted partial output, retry without a second user entry and completed-request replay protection.
- Real guest cookie ownership/isolation, no-store responses, signed identifiers, missing-session rejection, same-origin mutations, bounded JSON/body/schema validation and optimistic version checks.
- SDK output forwards text/context only and excludes reasoning events. Key absence fails safely before accepting a provider turn. Errors do not echo credentials or raw provider diagnostics.
- Preserved foundation artwork, navigation, 404 recovery, reduced motion, 320px reflow and effective 200%-zoom layout.
- Axe checks on changed screens/dialogs plus keyboard/focus tests. Final selected automated rules report zero violations; this is not full accessibility conformance.

Initial verification found an unfocusable scrollable message region and a test selector colliding with Next's route announcer. The region is now keyboard-focusable and the chat error alert is named. Review also corrected the save timeout and captured-version handling. A later copy-only assertion was updated to verify conflict and recovery semantics rather than exact prose. All affected cases and the complete suite were rerun successfully.

## Visual and source evidence

- [Website — desktop](phase-2-desktop-website.png)
- [Workspace — desktop](phase-2-desktop-workspace.png)
- [Website — mobile](phase-2-mobile-website.png)
- [Workspace — mobile](phase-2-mobile-workspace.png)
- [Synthetic chat widget — desktop](phase-2-synthetic-desktop-widget.png)
- [Synthetic chat widget — mobile](phase-2-synthetic-mobile-widget.png)
- [Synthetic confirmed business — desktop](phase-2-synthetic-desktop-confirmed-business.png)
- [Synthetic confirmed business — mobile](phase-2-synthetic-mobile-confirmed-business.png)

Synthetic screenshots demonstrate UI behavior only, not generated model responses. Parent visually inspected desktop website/widget and mobile business states. Official logo bytes and provenance are recorded in `public/brand/manifest.json`; custom artwork remains separately documented. Third-party font/icon licenses are served from `public/licenses/`.

## Remaining gate and deployment limits

Provide a funded project key securely in ignored `.env.local`, restart, and run `npm run test:live` against the production server. That separate opt-in script makes at most three synthetic-data model turns and checks actual extraction, correction, explicit confirmation and continued assistance without Google. It does not buy credits or change billing. Follow with an actual browser exchange and human checks for service grounding, uncertain pricing, missing details, corrections and prompt-injection resistance before marking the live gate complete. A tiny smoke check alone is not a broad quality evaluation.

Guest history uses bounded, ephemeral, single-process storage and a per-process signing secret. Restarting loses history; multiple instances would not share it. Durable session storage is required before scaled/serverless public release. Draft and informal Google skip state remain browser-memory only. Actual Google consent/storage belongs to the later implementation. No saved-analysis bonus or distributed persistence is claimed.

Native toolbar zoom, screen-reader speech, physical devices, real model latency/quality, provider billing/entitlement, actual Google data and voice remain unverified. Google approval and a managed test profile are still external prerequisites. Keep Phase 2 live acceptance BLOCKED and stop before Phase 3.

## 27 December 2026 Cloudflare update

The blocked statement above records the earlier OpenAI-only snapshot. The user selected Cloudflare Workers AI and supplied a locally ignored token. The production app now uses Gemma 4 26B for chat. A three-turn live synthetic chat check passed extraction, correction, explicit confirmation and Google opt-out continuation. Direct synthetic checks passed for Gemma vision, Aura speech output and Flux speech recognition; the first Flux attempt misheard one word, so recognition quality needs broader evaluation. Results and limits are in [Cloudflare model checks](cloudflare-models.md).

After the provider change, lint and typecheck passed, 23 unit/integration tests passed, the webpack production build succeeded, and all 34 desktop/mobile browser checks passed. The chat live gate is now met for the bounded synthetic scenario. Manual browser conversation, broad model quality, the voice UI, Google access and scaled persistence remain open. No customer data or credentials were committed.

### Final live browser acceptance update

The real browser conversation and focused semantic checks have now run. Six live model turns passed after fixing string-null fields and Gemma output truncation. Final checks passed: lint, TypeScript via production build, 24 unit/integration tests and 34 browser regression cases. The representative Phase 2 gate is complete; Phase 3 has not started. See [live browser results and limits](phase-2-live-acceptance.md). Broad adversarial quality, mobile live inference, scaled persistence and later Google/voice/report features remain outside this acceptance sample.
