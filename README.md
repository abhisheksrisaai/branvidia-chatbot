# Branvidia business discovery assistant

One Next.js/TypeScript app for website → chatbot → business discovery → optional Google connection → analysis → report. Real Cloudflare Workers AI chat and an eight-section multimodal AI report for the explicitly selected fictional demo profile are verified. Phase 3 includes server-side Google OAuth, accessible account/profile selection and a profile preview. Phase 5 adds bounded turn-based voice with transcript editing and speech interruption. Phase 6 adds evidence navigation, direct server-generated PDF download, and browser printing as a secondary option. The live Google pipeline retrieves authorized review/owner-media samples and generates the same eight-section report; actual Google acceptance still requires approved API quota and an authorized managed profile. Encrypted SQLite now preserves guest sessions, OAuth state and completed reports across restarts. Completed analyses retain up to 50 immutable guest-owned versions, grouped by business, and downloadable as PDF. The app is deployed on Railway at [branvidia-chatbot-production.up.railway.app](https://branvidia-chatbot-production.up.railway.app).

## Local setup

Use a supported Node.js version: 26.x (tested with 26.13.1), and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

If `.env.local` already exists, edit it instead of overwriting it. Open http://localhost:3000. Without a configured key, the app shows a clear unavailable state. It does not substitute canned replies or test fixtures.

For real chat with Cloudflare, open Dashboard → Workers AI → Use REST API → Create Workers AI API Token. Name the token for this local project, keep Workers AI Read and Edit permissions and restrict Account Resources to the intended account. Copy the token once into the ignored `.env.local` as `CLOUDFLARE_API_TOKEN`; copy the Account ID from the REST API page into `CLOUDFLARE_ACCOUNT_ID`. Set `AI_CHAT_PROVIDER=cloudflare` and `AI_CHAT_MODEL=@cf/google/gemma-4-26b-a4b-it`. If an older `.env.local` has an OpenAI model, replace that setting before restarting the server. A token's presence only enables a request; acceptance requires a successful real exchange.

The optional OpenAI adapter uses `AI_CHAT_PROVIDER=openai`, `OPENAI_API_KEY`, and an available tool-capable `AI_CHAT_MODEL`. Analysis uses that provider and a vision-capable `AI_ANALYSIS_MODEL` (defaults to the chat model). OpenAI adapter checks use synthetic credentials; real inference was verified with Cloudflare. OpenAI API billing is separate from ChatGPT Plus. There is no automatic provider fallback.

Keep keys and future OAuth/database credentials server-side. Never paste them into the chatbot, use `NEXT_PUBLIC_*` for secrets, or commit them. `APP_URL` must be an HTTP(S) URL. Configuration errors report variable names without input values.

## Optional Google connection

Follow [Google Cloud setup](docs/setup/google-cloud.md). Create a **Web application** OAuth client; for local use register exactly `http://localhost:3000/api/google/callback`. Add its values to ignored `.env.local` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, plus `GOOGLE_TOKEN_ENCRYPTION_KEY` (base64 encoding of 32 random bytes). Set `APP_URL=http://localhost:3000` and open that exact hostname. The callback is derived from `APP_URL`; arbitrary return URLs are not accepted. Restart after configuration changes.

After discovery and explicit summary confirmation, the customer can inspect the broad `business.manage` permission disclosure and choose to continue on Google's own page. The app requests only that scope and only implements account/location/profile/review/media reads. OAuth success does not establish API-project approval. The UI handles cancellation, no profiles, denied access, partial lists, reconnect and disconnect. A selected profile is tied to the current confirmed business summary and cleared if that summary changes. Google profile details are not sent to the conversation model; only the connection/source state is supplied so the chatbot can guide the visitor accurately.

When live access is unavailable, **Use demo profile** explicitly chooses fictional profile data without Google authorization. Demo labels remain visible through account/profile selection, analysis and report. The app never replaces a failed real Google read with demo data. The customer can exit the demo or continue ordinary chat at any time. The demo analysis uses five fictional reviews and two locally stored, visibly labelled drawn illustrations. It demonstrates the multimodal report flow; it does not inspect real customer photos or establish live Google access.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run start
```

E2E starts/stops its own production server on port **3100**. The normal local preview uses 3000. Synthetic browser response interception exists only in test files. SDK integration tests inject a synthetic model at the service boundary; there is no production mock flag. Real API boundary tests exercise production route handlers without paid model calls. Desktop/mobile use Chromium and mobile emulation; physical devices/Safari are not established by those results. Phase reports distinguish deterministic tests from real provider acceptance.

The build script selects webpack explicitly because the environment's default Turbopack production compilation stalled. `npm run build` is the normal production build command. To build into a separate directory while an existing dev server is running, use `NEXT_DIST_DIR=.next-phase7 npm run build`, then start it with the same variable. The complete acceptance evidence and limits are in `docs/verification/phase-1.md` through `phase-7-acceptance.md`.

To run the separate live smoke check after configuring the selected provider and starting the production server, use `npm run test:live`. It makes at most three model turns with synthetic business facts and checks extraction, correction, explicit confirmation and continued assistance without Google. It exits as BLOCKED without a configured provider and never changes billing. Cloudflare calls consume the account's daily Workers AI allocation. This smoke check does not replace human assessment of grounded responses.

For the Phase 4 demo path, start a production build and run `PHASE4_BASE_URL=http://127.0.0.1:3100 npm run test:phase4-live`. This makes one real multimodal Workers AI request with fictional demo records, then opens the resulting report in Chromium and checks its eight sections and demo disclosure. It is a live demo-path check, not live Google Business Profile acceptance.

For Phase 5, run `npm run test:voice-provider` for the bounded Nova-3/Aura-1 probe. To exercise the production voice route too, build with `NEXT_DIST_DIR=.next-phase7 npm run build`, start that build on port 3100 with `NEXT_DIST_DIR=.next-phase7 npm run start -- --hostname 127.0.0.1 --port 3100`, then run `npm run test:voice-live`. These checks use synthetic speech, make real metered model calls and do not open a physical microphone.

Optional bounded Cloudflare capability checks use synthetic data: `node --env-file=.env.local tests/live/cloudflare-preflight.mjs` for text, `node --env-file=.env.local tests/live/cloudflare-aura.mjs` for speech output, `python3 tests/live/cloudflare-vision.py` for image understanding and `python3 tests/live/cloudflare-flux.py` for streamed speech recognition. The Python checks require Pillow and websockets. Passing a model probe does not mean the voice UI or photo audit is implemented. See `docs/verification/cloudflare-models.md` for observed results.

## Current experience

- The website assistant opens a conversation directly. Optional expansion preserves messages, draft and business context without an introductory gate or login.
- Responses stream from the selected real provider adapter; Stop cancels the request. Failed replies can be retried without duplicating the user turn. Errors are sanitized.
- A narrow validated tool proposes business name, category, products/services, target customers and goals using supplied facts. Only explicit customer review confirms them. Corrections invalidate prior confirmation when the values change.
- The customer can keep chatting without Google, explicitly choose labelled demo profile data, or authorize real Google access when prerequisites are met.
- The explicitly selected demo profile can produce all eight report sections from five fictional reviews and two demo illustrations. Evidence links point to those sample records; response drafts are suggestions only. The report discloses that it does not use a real Google profile or customer photos. Download PDF is the primary export and returns a server-generated report with its original JSON snapshot attached; browser printing is a secondary option. Up to 50 immutable saved report versions survive restarts within the owning guest session’s retention window and appear in the business dashboard with open/delete controls.
- Optional turn-based voice is available when Cloudflare voice credentials and the shared chat model are configured. It asks for the microphone only after the customer clicks Start speaking, sends a bounded recording to Nova-3, uses the same chat context, and can return Aura-1 speech. It is not continuous full-duplex voice; users can stop playback and use text. Proper names may be transcribed incorrectly, so transcripts remain visible in the conversation. Audio is sent for inference and is not stored by this app.
- A selected real Google profile can run the live review/photo pipeline: current account/location access is revalidated, reviews and owner-media pages are bounded, and eligible Google-hosted image pixels are downloaded without OAuth headers. Missing or partial evidence is disclosed. This branch is verified with synthetic Google transport boundaries; actual Google acceptance remains blocked by approval/quota and a legitimate managed profile.

## Architecture and boundaries

`src/app` contains thin pages/API handlers; `src/features` owns chat/business/report UI; `src/contracts/chat.ts` defines validated requests and business context; `src/server/chat` owns grounded prompts, direct AI SDK provider access, quotas and guest history. `src/server/security` validates same-origin JSON requests and bounds body sizes. `src/config`, `src/content`, `public/visuals`, and `tests` hold their corresponding concerns. Test/build dependencies are pinned in the lockfile. Manrope is self-hosted and third-party notices are included.

The app uses signed HttpOnly guest cookies and encrypted SQLite on a persistent local volume, with a default one-hour guest inactivity expiry. Sessions, signing material, OAuth state/tokens, selected profiles, current reports and rate windows survive restarts. Ownership comes from the server session; browser-supplied owner IDs are never accepted. Interrupted chat and analysis recover explicitly rather than continuing abandoned work. Google tokens remain separately owner-encrypted and server-only, and disconnect clears authorization and report access. A temporary draft alone is held in sessionStorage around OAuth.

Hosting requires **one long-lived Node26 process and a persistent local disk**, with `DATA_DIRECTORY` and `STORAGE_ENCRYPTION_KEY` set for a public `APP_URL`. Serverless/multiple-instance hosting is unsupported and known serverless runtimes are rejected. Local previews default to ignored `.data/` with a private generated key. Preserve the storage key and encrypted disk across deployments; never submit either. See [durable storage](docs/durable-storage.md) for configuration, expiry, backups and runtime limitations. Use separate data directories when running dev and production servers concurrently.

Server limits are centralized in `src/server/chat/settings.ts`: timeout, output tokens, session count/TTL, message count, per-session/global request rates and concurrent turns. `CHAT_TIMEOUT_MS` defaults to 45000 and is capped below the 60-second route/client boundary. No raw prompt/provider diagnostics are logged. The response policy disables camera and permits microphone access only on the same origin. The UI still requests microphone permission only after an explicit Start speaking action.

## Remaining live prerequisites

Historical verification reports record successful checks for chat discovery, correction, prompt-injection, pricing-uncertainty, Nova-3 transcription, shared chat inference, Aura-1 speech and a fictional multimodal report. Workers AI requests are metered; short audio is bounded by app limits, but usage can incur charges. Approved Google Business Profile API access and an authorized managed business remain prerequisites for live profile/review/photo acceptance. No fixtures can satisfy that live gate. The public app is available at [the live Railway site](https://branvidia-chatbot-production.up.railway.app). See the Railway section below for the deployed configuration and `docs/durable-storage.md` for the supported persistent-volume hosting topology. Historical provider checks are reported evidence from their dated verification runs, not a claim that metered inference was re-measured during every documentation update.

See `research/phased-implementation-plan.md`, `docs/design/`, `docs/verification/` and the visual provenance manifests for scope, design decisions and tested evidence.


To verify a real production restart using synthetic demo records and one metered multimodal call, run `NEXT_DIST_DIR=.next-live-durable node tests/live/durable-production.mjs` after building that directory. It creates/removes its own temporary database, starts/stops a server on port 3112, verifies unchanged report/context/profile after restart, and checks isolation and disconnect. See [live pipeline and storage acceptance](docs/verification/live-google-durable.md).

## Encryption keys and safe source delivery

After copying the example environment file, run `node src/tooling/generate-local-keys.mjs` to fill missing Google-token and storage encryption keys directly in ignored `.env.local`. It preserves existing keys and reuses an existing local storage key; it never prints secret values. Keep that file and your storage key backups private.

To create a source-only archive, run `python3 src/tooling/package-submission.py`. The explicit allowlist excludes `.env.local`, `.data/`, dependencies, build folders and local agent configuration. The archive is written to ignored `artifacts/branvidia-submission.zip`. Never zip the entire workspace. Git commits are a separate local workflow; the archive does not require a commit. Follow the demonstration steps in `docs/submission-demo.md`.

## Report completeness and saved versions

The report shows an app-defined profile readiness score with visible weights and assessed coverage. Unknown API fields are excluded rather than failed; this is not an official Google score or ranking prediction. Photo insights request observed relevance, a concrete improvement and a content opportunity. An owner checklist distinguishes suggested photo types from proven omissions in a limited sample. Earlier reports remain immutable snapshots; rerun analysis for the expanded recommendations.

Saved analyses retain the latest 50 completed versions for the guest session, grouped into a business dashboard, with open/delete controls and pagination. Google disconnect removes Google-source history; labelled demo history remains. Retention follows guest inactivity expiry, not a cross-device account. Download PDF returns a branded paginated document with sections, score breakdown and source text, plus the exact JSON snapshot as an attachment. Unsupported font characters appear as Unicode code points; browser print remains available. The direct export uses text and photo captions without fetching external images or interpreting HTML.

## Deploy on Railway

Deployed: a production deployment performed on 27 December 2026 is live at https://branvidia-chatbot-production.up.railway.app (Railway project `radiant-surprise`, US East, 1 replica, persistent volume mounted at /data, smoke-tested end to end including live Google authorization — profile retrieval remains blocked by Google API quota/approval, as described below). The steps below reproduce it.

1. Create a Railway service from this repository. The committed `Dockerfile` pins `node:26-alpine` and `railway.json` selects the DOCKERFILE builder; the production build log (27 Dec 2026) confirms `docker.io/library/node:26-alpine` was pulled and built successfully. Do NOT use the Nixpacks builder for this repo: it ignored `.node-version` (26), defaulted to Node 18, and failed with EBADENGINE. `.node-version` declares 26 but does not by itself configure Nixpacks.
2. Configure server variables: AI_CHAT_PROVIDER=cloudflare, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_TOKEN_ENCRYPTION_KEY, and APP_URL=https://<your-service>.up.railway.app. Optional AI_CHAT_MODEL and AI_ANALYSIS_MODEL must support the app's text/tools and vision inputs respectively.
3. In the Railway dashboard, create a persistent Volume and mount it at /data. Set DATA_DIRECTORY=/data. Run one service instance and one Node process; this SQLite design does not support horizontal replicas or serverless hosting.
4. Generate STORAGE_ENCRYPTION_KEY with `openssl rand -base64 32` and set it as a Railway secret. Generate GOOGLE_TOKEN_ENCRYPTION_KEY the same way if provisioning a new environment. Preserve these keys across restarts; never commit their values or rotate a key over existing encrypted data without migration.
5. Register https://<your-service>.up.railway.app/api/google/callback as an authorized redirect URI in the existing Google OAuth web client. API approval/quota and an authorized managed profile remain separate prerequisites; the labelled demo remains available.
6. Verify the build log's actual Node version, healthcheck, custom PORT start, mounted storage, streaming, callback and restart persistence after deployment. The repository uses npm ci && npm run build and npm run start -- -p $PORT. All of these were verified against the live deployment on 27 December 2026 (homepage/workspace HTTP 200, real chat streaming, Google authorization to the production callback with the expected quota error on profile fetch, demo analysis with score/photo insights saved on the volume).

Railway's Free/Trial entitlements depend on current account eligibility and credit limits; no-card trial access may be restricted, expire or exhaust its allowance. Services using Railway's sleeping/serverless feature can sleep while idle and incur a cold start. Do not promise permanent always-on free hosting; inspect the account dashboard and current plan terms before deploying, and test the effect of sleeping on this app's background analysis jobs.

## License

Original project code is licensed under the [MIT License](LICENSE). Branvidia branding, the company assignment brief, and third-party assets retain their respective rights and are excluded from that grant; see [third-party notices](THIRD_PARTY_NOTICES.md).
