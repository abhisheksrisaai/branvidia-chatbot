# Live Google pipeline and durable storage acceptance

This supersedes the implementation gaps recorded in fresh-build-audit.md and the original Phase 8 storage prerequisite. No public deployment was performed.

## Implemented behavior

The selected live profile can now start analysis. The server revalidates the account/location under the current Google grant, reads v4 reviews and owner-media pages, and normalizes a bounded evidence sample. At most three pages per collection are requested; the AI receives no more than 40 review records/40,000 comment characters and six downloaded photos. Reviewer identities are omitted. Owner media is not claimed to include every customer-uploaded photo.

Photo downloads use only HTTPS googleusercontent.com hosts returned by the media adapter. OAuth headers are never sent to image hosts; redirects, unsupported MIME types and streamed payloads over 3 MB are rejected. Downloads run in batches of three. Failed images preserve retrieved review evidence. Report source, incomplete collection, truncation, inaccessible pixels and inspected-image counts remain visible. Only inspected images may support image-content findings. No reviews/pixels produces explicit unavailable sections; no failed Google operation silently inserts demo records.

Eight required report sections, draft replies, source evidence navigation and browser print/save as PDF work for both source modes. Google source reports display eligible image URLs with no referrer; unavailable/unsafe images retain captions without an external image request. The live Analyze action discloses that a bounded sample is sent to Cloudflare AI. The existing broad Google scope remains accurately described, and all Google actions are reads or authorization/revocation operations.

Encrypted SQLite preserves server-owned guest sessions, context, signing material, idempotency/retry data, Google pending state/tokens/selection, current analysis/report and rate windows. Guest ownership and authenticated encryption isolate records. Completed reports survive process restart; interrupted chat is retryable and a running analysis restores as failed with a retry instruction. Disconnect removes saved authorization and report access. Expiry and operator erasure are described in ../durable-storage.md.

## Verification

- npm run lint and npm run typecheck: passed.
- npm test: 112 unit/integration tests passed.
- NEXT_DIST_DIR=.next-live-durable npm run build: passed.
- Desktop/mobile production browser suite: 62 passed, including Google-source report, partial coverage, image destination filtering, accessibility automation and labelled demo flow.
- Added synthetic Google boundary checks: pagination/deduplication, owner revalidation, revoked grants, quota failure without fixtures, missing evidence, rejected media destinations, download failures, streamed oversize rejection, live report generation, stale selection, owner isolation and interrupted-analysis recovery.
- Separate-process storage tests: encrypted data, persistent signing secret, owner isolation, expiry/deletion, wrong-key rejection, concurrent-process rejection/dead-process lease recovery and busy chat hydration passed.
- NEXT_DIST_DIR=.next-live-durable node tests/live/durable-production.mjs: passed. One real multimodal inference with five fictional reviews/two illustration images produced a report. A full production-process restart restored context, selected demo profile and the exact report; another guest was isolated; disconnect cleared report access. This used a temporary database and no Google customer data.
- Real production chat smoke: three turns passed for five fields, correction, explicit confirmation and optional Google.
- Real production voice smoke: synthetic audio -> transcription -> shared chat -> speech passed. No physical microphone opened.

The final photo-rendering UI change was rebuilt and browser-regressed after the live storage/chat/voice runs; it does not alter their server paths. AI calls are metered and these short synthetic samples are not a guarantee of all model outputs or accessibility conformance.

## Still blocked by Google approval and business access

The user previously measured successful OAuth and a Google listing response of HTTP 429 with quota 0. That external state was not re-established with private credentials during this run. There is still no approved API project and authorized managed profile available for live acceptance. Consequently these remain unverified against actual Google:

1. Real account/location selection and profile retrieval with nonzero approved quota.
2. Actual v4 review and owner-media responses, including eligible real photo URLs/bytes.
3. The complete real Google profile -> real evidence -> AI report journey and revocation/reconnect against the authorized account.

Once access is available, enable Account Management, Business Information and Google My Business APIs, authorize a legitimate managed business, select it and click Analyze Google profile. Check returned source/coverage and all eight sections; then disconnect/reconnect. Synthetic transport tests and the live demo inference do not count as real Google acceptance.

## Hosting constraints

Use one long-lived Node26 process on one host with a persistent local volume. Public APP_URL requires DATA_DIRECTORY and a stable STORAGE_ENCRYPTION_KEY; preserve the Google token key too. Serverless, multiple serving processes, network-shared SQLite and horizontal scaling are unsupported. A process lease fails closed on a competing process. Hosted OAuth callback, reverse-proxy streaming/TLS and physical microphone still need deployment/browser checks. See ../durable-storage.md for backup/key/runtime details. The current report persists within its guest session; no cross-device account history or multi-report dashboard is claimed.
