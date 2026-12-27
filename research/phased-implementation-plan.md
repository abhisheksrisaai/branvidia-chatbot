# Branvidia: phased implementation and verification plan

Updated 27 December 2026. Delivery target: end of 27 December 2026. This supersedes the execution order and tentative provider recommendation in `implementation-plan.md`; that document retains the full assignment mapping and underlying API/data requirements. This is the implementation roadmap; completed and blocked work is summarized below and recorded in phase verification documents.

Build the complete authorized customer journey with real APIs, then require evidence before each phase is marked complete. The current external blocker remains an approved Google Business Profile API project and a real profile whose owner/manager can authorize the test.

## Current execution status — 27 December 2026

Phase 1, the representative Phase 2 gate, the Phase 4 demo analysis path, the bounded Phase 5 turn-based voice path, Phase 6 report polish and Phase 7 local security/AI-quality acceptance are implemented and verified with Cloudflare Workers AI. Phase 3 implements optional Google OAuth, profile retrieval and an explicitly selected fictional demo path. The current cumulative production build, 97 unit/integration tests and 60 desktop/mobile browser tests passed. Live checks on the final local production candidate passed a nine-turn discovery/quality set, Nova-3/Aura-1 voice plus the configured chat model, and a multimodal fictional demo analysis using five reviews and two local illustrations; all eight report sections rendered in Chromium. No live Google profile/reviews/photos or physical microphone were used. The user reports a successful live Google consent flow and a 429 with zero API quota when listing profiles. **Live profile/review/photo acceptance remains blocked** until Google Business Profile API approval and an authorized managed profile with eligible source media are available. The voice feature is turn-based, not continuous full-duplex; proper-name accuracy remains limited, but the transcript can be reviewed and corrected before chat. See [Phase 3 verification](../docs/verification/phase-3.md), [Phase 4 demo verification](../docs/verification/phase-4-demo.md), [Phase 5 voice verification](../docs/verification/phase-5-voice.md), [Phase 6 report polish](../docs/verification/phase-6-report.md) and [Phase 7 acceptance](../docs/verification/phase-7-acceptance.md). Provider recommendations below record the original proposal; the current configured chat and multimodal analysis provider is Cloudflare, with no automatic fallback.

## 1. Source of requirements and scope

Priority order:

1. The user's instructions and their reported clarification from Branvidia: professional, genuinely working APIs; delivery tomorrow; voice and appropriate original visuals.
2. The supplied `Branvidia Internship Task.pdf`: chatbot-led discovery, optional opt-in, Google connection, profile/review/photo analysis, eight report sections, polished responsive UI, secure credentials and submission requirements.
3. Current official API/SDK documentation and policies for technical implementation.
4. Company research and the user's reverse-engineering artifact as business/design context, with claims and inferences kept distinct.

The PDF does not specifically require voice or GPT-generated artwork. They are included as user-requested additions, not misrepresented as written assignment requirements. Real Google photos are analysis evidence; generated assets are interface artwork only.

The assignment's required order is preserved:

**Website → Branvidia chatbot → understand business → explicit opt-in → Google authorization → select Business Profile → AI analysis → reviews/photos → suggestions → final report.**

Do not put a login/dashboard ahead of discovery or make Google connection compulsory. Google refusal preserves ordinary text/voice company assistance, without a claimed profile audit.

### Website-to-chatbot acceptance clarification

Checked against PDF sections 1, 2, 4 and 5 after Phase 1. The website is the entry point; rebuilding Branvidia’s company website is not an assignment requirement. Our original website surface is an integration host for evaluation. Installation on the actual company domain requires authorized repository/deployment access.

The finished primary journey must be:

1. Visitor opens the assistant on the website and can immediately begin a real conversation in that interface. Do not require an introductory modal followed by a second “Explore the workspace” action before chatting.
2. The chatbot conversationally learns business name, category, products/services, target customers and goals, with visible correction/confirmation.
3. Once relevant context is understood, the chatbot offers an explicit optional Google opt-in. Declining keeps ordinary company/business assistance available.
4. After acceptance, use real Google authorization, return to the same conversation and let the customer select an accessible Business Profile.
5. Show actual retrieved profile information, then genuine profile-analysis and review/photo-analysis stages, grounded optimization suggestions and the final report with all eight required sections.

A larger workspace is an optional expansion of the same assistant, not a separate product, mandatory dashboard or restarted conversation. Expansion must preserve messages, draft, confirmed context and workflow state. Supporting Business/Report views do not replace chatbot guidance or require the customer to orchestrate the workflow manually. Voice remains a user-requested addition to this same flow.

The completed website surface opens the real shared conversation directly. The workspace expansion preserves the same messages and business context; it does not introduce a second discovery gate. Later cumulative acceptance must demonstrate every required available stage in order, with external live Google prerequisites reported separately.

Company research supports a practical business-growth assistant that explains services and helps a business understand its presence. The user's [reverse-engineering artifact](</Users/abhishek/.aside/u/0/sessions/2026-12-26_0N7mBSfU4xCvETkV/artifacts/branvidia-reverse-engineering-report.md>) informs the reusable-widget and unified-workspace concept. Its public-bundle observations do not justify copying source, using private endpoints, claiming untested features or rebuilding all Neuclias modules.

## 2. Provider and model decision

### Recommended production path: one direct OpenAI API account

| Workload | Proposed model | Role |
|---|---|---|
| Routine discovery, company chat and context extraction | `gpt-6-luna` | Efficient real streaming chat and typed tool output |
| Review/photo analysis and final structured report | `gpt-6.2-sol` | Text/image reasoning with schema-validated findings |
| Natural spoken conversation | `gpt-live-1.2` | Full-duplex voice that can delegate to the same application backend |
| Optional lower-cost voice alternative | `gpt-realtime-2.1-mini` | Realtime speech/tool workflow; select instead of Live only after account/SDK smoke checks |
| Build-time raster artwork, if API generation is used | `gpt-image-2.6-flare` | Original welcome/assistant illustration; not customer evidence |

These exact IDs are documented currently; availability in the user's account is unverified. Luna and Sol support image input, streaming, function calls and structured output. Live handles the spoken interface while business analysis stays in the shared backend. Keep voice and report schemas separate; a voice model's speech capability is not proof it can enforce the report schema. [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol), [Live](https://developers.openai.com/api/docs/models/gpt-live-1.2), [Realtime mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini), [image model](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare)

Use OpenAI's Responses API through the selected AI SDK adapter for text/vision. Use the documented Live WebRTC flow for voice; do not run Live and Realtime transports simultaneously. Do not add a flagship heavy model to every chat turn merely because it is available. Escalation to the audit model is explicit and cost-bounded.

### Alternative: paid Gemini API

`gemini-helium` can cover chat, review/image analysis and structured reports. `gemini-live-1` is the separate production voice option; it does not replace schema-validated analysis. `gemini-4-neon` is an optional higher-capability choice only if an evaluation and actual account availability justify it. No automatic cross-provider fallback sends business data elsewhere without the user's knowledge. [Helium](https://aistudio.google.com/docs/models/gemini-helium), [Live](https://aistudio.google.com/docs/models/gemini-live-1), [Neon](https://aistudio.google.com/docs/models/gemini-4-neon)

### What the user's subscriptions establish

- **OpenAI:** if this means a ChatGPT subscription, developer API billing is separate. Some eligible subscriptions can have activated credits, but those must be verified; “I have OpenAI” alone does not prove a funded API project or model access. [Billing](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform)
- **Gemini Plus:** an app membership does not establish a paid API project, quota or model access. Verify Cloud billing/API credentials separately. [Membership benefits](https://support.google.com/accounts/answer/16882689?hl=en), [API billing](https://aistudio.google.com/docs/billing)
- **OpenCode Go:** useful for coding/development. Current Go documentation describes coding-agent traffic; hosted-service terms restrict third-party availability without written approval. Do not route website visitors through the personal allowance without that approval or disguise the traffic as a coding client. [Go](https://opencode.ai/docs/console/go/), [terms](https://opencode.ai/legal/terms-of-service)

Previous personal Go configuration is historical context, not evidence that a current model/key works. No personal configuration or credentials need to be read or changed for this plan. Before building, verify the selected runtime with a small real text, image and voice connection smoke test using securely provisioned credentials.

### Budget and data handling

Live currently lists active audio at $0.05/minute and standby at $0.02/minute, with backend inference billed separately. This is provider list pricing, not an estimate of the user's total bill. Do not preconnect voice or leave paid standby active unintentionally. Configure session, token, image, concurrency and retry budgets centrally. [Live pricing](https://developers.openai.com/api/docs/models/gpt-live-1.2)

For customer data, verify the selected provider's processing/retention settings. Use non-persistent response settings where supported and disable prompt/audio payload logs; do not claim this eliminates all provider-side retention. Google authorization, AI-processor disclosure and GBP storage restrictions still apply.

## 3. UI/UX direction selected from research

I browsed the requested [Dribbble chatbot gallery](https://dribbble.com/search/chatbot). The following are references for patterns, not designs/assets to copy:

| Reference | Observed pattern | Decision for Branvidia |
|---|---|---|
| [AI chatbot — Untitled UI, Jordan Hughes](https://dribbble.com/shots/26961204-AI-chatbot-Untitled-UI) | Visually inspected: compact assistant panel, suggested actions, voice transcript and deliberate confirmation controls | Use a clear launcher-to-workspace transition and readable inline actions |
| [AI Web Chatbot Dashboard, Ronas IT](https://dribbble.com/shots/27492399-AI-Web-Chatbot-Dashboard) | Visually inspected: calm desktop conversation with structured visual recommendation cards | Use evidence/recommendation cards inside a readable workflow; retain Branvidia's own visual identity |
| [Mobile AI Chatbot, Ronas IT](https://dribbble.com/shots/25640525-Mobile-AI-Chatbot) | Designer description distinguishes text and voice screens; not a tested interaction | Offer focused mobile modes without adopting its decorative dark-gradient treatment |

Chosen direction: **a conversation with an evidence panel**. Use light neutral surfaces, deliberate violet actions, strong typography, restrained dividers and genuine business data. The right panel evolves from business context to connection/preview and finally to insights. Avoid unrelated workspaces, upgrade banners, invented performance charts and a large decorative robot competing with the work.

### Updated user direction: official brand fidelity

The user requests close visual alignment with Branvidia’s official website, polished rather than identical, retaining exact official assets such as the company logo. This supersedes the temporary project-created wordmark treatment used in Phase 1. Verify the official asset source and preserve logo proportions before replacing temporary branding; do not recreate the logo with typography or generated imagery. Record source URLs and local asset provenance. Closely match the verified brand palette, typography, tone and visual character while designing an original layout and a clear, accessible customer journey. Do not copy the company’s source code or dashboard layout. Custom artwork should support the official identity rather than compete with it.

This direction is recorded for subsequent implementation; the official logo has not yet been sourced or installed. The user will assess the overall experience once the full implementation is complete. That does not waive cumulative phase verification or constitute completion of any future phase.

### Layout and interaction

- **Website:** original company-oriented surface with an obvious assistant action and a reusable compact chat widget.
- **Desktop workspace:** chat column and persistent business/evidence panel. Expand the report with section navigation when complete; keep connection and coverage visible.
- **Mobile:** one main column with clear Chat / Business / Report navigation as those views become available. Preserve state across views and respect the on-screen keyboard.
- **Voice sheet:** separate, focused Start / Mute / End controls with live captions. It must always be possible to return to text.
- **Consent card:** prominent explanation and real choices; voice cannot silently approve Google scopes.
- **Evidence cards:** actual review/photo references, source date, inspected/fetched counts, and unavailable/partial indicators.
- **Report:** all eight mandatory sections, text-labelled score/summary and prioritized owner actions.

Use the token proposal from the original plan as a starting point; verify real contrast. Select at most two complementary, properly licensed/self-hosted typefaces. Draw stateful voice activity, charts and progress in code; their state must reflect actual media/API events. Do not use an animated waveform to imply the microphone is receiving audio when it is not.

### Visual asset plan

1. Generate one small original welcome/assistant-identity illustration through the GPT image-generation tool when implementing the visual phase. Ask for a calm abstract communication/business-presence motif, transparent or clean light background, Branvidia-compatible violet, and no text or Google branding.
2. Generate an additional empty-state illustration only if the chosen layout needs it. Avoid redundant large artwork in the working report.
3. Keep buttons, icons, diagrams, charts and waveforms as native components/SVG/CSS where that is more appropriate than raster generation.
4. Save selected artwork inside `public/visuals/`, record its prompt/source in an asset manifest and create appropriately sized/optimized variants. Test alpha edges, cropping, mobile presentation and accessibility text.
5. Never generate substitute customer photos, fake reviews, Google consent screenshots or successful-analysis evidence. Do not embed generated text in images that should be selectable interface copy.

Image generation is build-time design work, not an extra customer-facing feature. No image-generation request has been executed during this planning update.

## 4. Architecture and codebase organization

Retain one Next.js/TypeScript app, selected shadcn/Tailwind components, Better Auth, PostgreSQL/Drizzle and real server-side Google adapters. No separate Python service, vector database, desktop-control agent or multiple workflow engines are needed.

```text
src/
  app/                       # thin pages, layouts and route handlers
    api/
      auth/                  # library-managed OAuth/session handlers
      chat/                  # authenticated/guest chat boundary
      business-context/      # confirmed customer intake
      consents/              # versioned decisions
      google/                # accounts, locations, preview, disconnect
      analyses/              # bounded real analysis stream
      voice/                 # session creation and approved delegation
    workspace/
  features/
    chat/                    # messages, composer, widget, turn state
    business/                # summary, consent and location selection
    analysis/                # progress and result presentation
    report/                  # eight sections and evidence components
    voice/                   # media lifecycle, captions and controls
  components/ui/             # shared, accessible primitives
  server/
    auth/                    # identity, sessions and ownership
    google/                  # documented API clients and normalization
    ai/                      # provider/model factories and prompt contracts
    analysis/                # orchestration, rubric and evidence validation
    voice/                   # transport setup and private tool gateway
    db/                      # schema, migrations and repositories
    security/                # rate limits, safe fetch and sanitized errors
  config/                    # validated env, budgets, feature settings
  contracts/                 # shared request/result schemas and types
  content/                   # approved company facts, sources and UI copy
public/visuals/              # approved/generated build-time assets
tests/
  unit/
  integration/
  e2e/
  fixtures/                  # synthetic, test-only; never production fallback
evals/                       # bounded source-grounded AI cases
docs/verification/           # phase gates and final live evidence
```

Do not create empty scaffolding or abstraction layers just to match the tree. Add modules when the feature needs them. Route handlers validate inputs/session, call a service and serialize safe output; they do not contain prompts, database logic and UI rules together. Text and voice invoke the same business services and permissions.

### Configuration rules

No embedded secrets, fixed sample users, canned production answers, fake audit results or repeated magic values. Put model IDs, sample limits, timeouts, rate limits and voice budgets in validated configuration; use CSS tokens for design values and maintained source-linked content for company facts. Legitimate labels, schemas and rubric definitions belong in versioned code/content rather than being scattered or hidden in environment variables.

Expected secret/config names include `OPENAI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `APP_URL`, `AI_CHAT_MODEL`, `AI_AUDIT_MODEL`, `AI_VOICE_MODEL` and configurable budgets. Missing required production configuration fails clearly; it never enables an unnoticed fake provider. `.env.example` contains placeholders only. Test fixtures and test keys do not ship as runtime defaults.

## 5. Voice agent design

Treat “similar to Skydive or Dot” as a natural, interruptible voice interaction with visible task progress, not a promise to duplicate those products or control the user's desktop. No camera, screen recording, wake word, phone calling or always-on background monitoring is needed.

### Primary implementation: GPT-Live 1.2

Browser microphone/audio and a data channel use WebRTC. A protected server route performs the documented Live session setup and SDP exchange using the project key server-side. Client delegation forwards requested actions to authenticated app endpoints; those endpoints enforce consent, session and location ownership independently. Do not confuse this setup with Realtime's separate short-lived `client_secrets` flow. [Live setup](https://developers.openai.com/api/docs/guides/live), [WebRTC](https://developers.openai.com/api/docs/guides/voice-webrtc)

The voice layer can collect business details, propose a visible consent card, request a permitted analysis and explain validated findings. It delegates actual business logic to the text/analysis backend. It cannot assert Google access before confirmation, infer permission from microphone access, publish replies or change a profile.

Use one synchronized conversation/business context with deduplicated event IDs. Validate tool arguments server-side. A tool's claimed user/business identifier is never identity proof. Reconfirm names/category values that were misheard before starting an audit.

### Required states and lifecycle

Idle → requesting microphone → connecting → listening ↔ speaking/delegating → muted/reconnecting/error → ended. Display an AI-voice label, transcript/captions, clear mic status and cost-conscious session controls.

- Start only on an explicit user action and browser permission.
- Support genuine interruption; stop outdated queued speech and keep transcript state consistent.
- Distinguish **stop speaking/end voice** from **cancel the running analysis**. Barge-in alone must not accidentally cancel an audit.
- End/disconnect releases microphone tracks, audio output, peer connection and session resources.
- A top-level Google OAuth redirect ends the voice transport cleanly. Preserve the confirmed business context, then offer an explicit Resume voice action after return; do not silently restart microphone capture.
- Handle microphone denied/missing, network loss, expired session, rapid double-start, navigation and tab close.
- Keep raw audio recording off by default; minimize transcript persistence and disclose the processor. Request no camera access.
- Configure short idle and maximum-session limits. Initial proposal: 30 seconds idle before a deliberate pause/end choice and a five-minute session cap, adjusted after testing. These are centralized application settings, not provider limitations.
- Avoid live secrets, Google tokens and complete private datasets in captions, tool arguments visible to the browser, logs or media diagnostics.

If Live is unavailable in the funded account or fails the transport smoke test, explicitly choose Realtime mini or Gemini Live before implementation; do not silently switch services. A dictation button plus browser speech synthesis is not acceptance for the requested live voice agent.

## 6. Cumulative verification cadence

Updated user direction: run the cumulative test/build/end-to-end gate after each group of two or three implementation phases, fixing failures before continuing. Use judgment to run focused checks earlier when a change or failure requires them. The phase-specific verification lists below describe coverage required at the next cumulative gate; they no longer require a full gate after each individual phase.

At each cumulative gate:

1. Review the feature list and requirement mapping; exercise success, error, cancellation and permission paths relevant to every completed feature.
2. Run lint, type checking, unit/API tests and a production build with the committed dependency lockfile.
3. Start the production build and run the cumulative browser suite from website entry to the newest implemented stage, on desktop and mobile. Run keyboard/focus checks on changed controls.
4. Repeat relevant real provider/Google/voice smoke checks once those integrations exist, within the agreed cost and data budget. Fixtures cover negative cases; they do not count as live API evidence.
5. Regress previously completed features, including text/voice consistency after voice is added. From Phase 4 onward, run the full available Google-to-report flow; from Phase 5 onward include voice.
6. Inspect browser console, sanitized server errors, leaks and artifacts. Fix blocking failures and rerun affected checks before marking the phase complete.
7. Record tested revision, commands, case counts, screenshots/traces where useful, live evidence, remaining limits and pass/fail/blocked status under `docs/verification/`.

Proposed scripts are `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build` and `start`; they must be implemented and actually run, not documented as pre-existing commands. Small real AI checks/evals are separate, cost-bounded runs.

An early phase cannot truthfully verify a future feature. Its end-to-end test reaches the current feature boundary; the full required customer journey is mandatory when implemented. A live-access blocker is recorded as blocked, never turned into a passing fixture. Independent UI/test work may continue while access is resolved, but the dependent live phase is not complete.

## 7. Preflight before Phase 1

Verify securely provisioned OpenAI API billing/model access, real text/image/voice connection, Google OAuth configuration, database/deployment access and a real authorized Business Profile. Do not paste secrets into chat or commit them.

The user currently lacks both approved GBP project access and a managed profile. Branvidia should supply an approved project/developer access and an owner/manager able to authorize a real profile. API approval, OAuth consent and profile ownership are separate prerequisites; no deadline promise can bypass them. [Google prerequisites](https://developers.google.com/my-business/content/prereqs)

Record the preflight result even if some access is pending. This is an access check, not a phase claiming an application build. No live model or Google request was made for this document.

## 8. Implementation phases

### Phase 1 — Foundation, visual system and original assets

**Deliver:** typed app, thin route structure, validated config, responsive website/widget/workspace shell, design tokens, keyboard-ready primitives, selected GPT-generated artwork and an asset manifest. Establish test/build scripts and sanitized errors. No fake connected states appear in the product.

**Verify:** clean installation; config failures contain no secrets; production build/start; launcher/open/close; navigation and viewport behaviour; focus/labels/contrast/zoom/reduced motion; image optimization and layout stability. Any synthetic component data is isolated to tests.

**Gate:** production-served shell passes desktop/mobile E2E and build checks. Evidence clearly says that live chat and Google features are not implemented yet.

### Phase 2 — Real text chatbot and confirmed business context

**Deliver:** actual streamed model responses; source-grounded company answers; all five business fields collected conversationally; editable confirmation card; correction, stop/retry and uncertainty handling; guest ownership; narrow validated tools. Keep service/custom-agent/subscription distinctions from company research.

**Verify:** real inference; valid/invalid tool output; missing fields and corrections; model timeout/rate limit; company-price uncertainty; prompt injection in user text; duplicate sends; context across workspace views. Repeat Phase 1 and production-build checks.

**Gate:** visitor can start real discovery directly in the website assistant, optionally expand without losing messages/context, and reach a genuinely confirmed business summary with no Google requirement and no canned answers.

### Phase 3 — Real Google authorization and profile retrieval

**Deliver:** optional disclosure/consent, real Google-hosted OAuth, validated callback/scopes, secure session transfer, encrypted server-side token storage, account/location selection, live preview, pagination, reconnect/disconnect and permission errors. Use no Gmail/Calendar/Drive scopes.

**Verify:** accept/decline/cancel, invalid state, missing scope, expired/revoked token, no managed locations, unapproved API project, unauthorized location ID and cross-user access. Perform actual account/location/profile retrieval with a valid approved project. Repeat all completed chat/shell checks and build/start.

**Gate:** a real owner-selected profile is shown; refusal preserves chat. Without approved access and a real profile, record this phase as blocked rather than passed.

### Phase 4 — Real review/photo analysis and complete report

**Deliver:** bounded review/media reads, normalization and coverage; real review inference and actual image inspection; schema/evidence validation; deterministic rubric; genuine progress; final report and grounded text follow-ups. Keep the single-request interruption/timeout limits from the underlying plan honest.

Mandatory sections: **Business Overview; Google Business Profile Review; Customer Review Insights; Photo Insights; Problems Identified; AI Optimization Suggestions; Suggested Review Responses; Suggested Next Steps.**

**Verify:** mixed/multilingual/empty reviews, incomplete pages, inaccessible images, image bytes actually sent, metadata-only limitations, malformed model output, invented evidence IDs, unknown score inputs and partial/timeout/interrupted runs. Check the same sources produce consistent deterministic score components. Run the complete live website → discovery → opt-in → Google → reviews/images → report journey and all cumulative tests/builds.

**Gate:** every required report section contains real supported findings or an honest empty/unavailable explanation. A real populated authorized profile is used to demonstrate review and vision capabilities; static results cannot satisfy acceptance.

### Phase 5 — Live turn-based voice agent using the same business workflow

**Delivered:** an explicit user-initiated microphone flow records a short audio turn, calls Cloudflare Nova-3 for transcription, lets the customer review or edit the transcript before chat, passes the approved text through the existing chat service/context, and optionally calls Aura-1 for MP3 speech. The recording is bounded by byte, duration, timeout and per-session rate limits; it is not persisted by the app. The customer can cancel recording/request work, stop playback or interrupt playback by starting a new recording, and continue by text. Camera remains disabled. The same-origin policy allows the app's microphone UI. This remains turn-based voice, not continuous full-duplex or barge-in while audio is playing.

**Verify:** live-provider smoke confirms Aura-1 output and Nova-3 transcription; a production-served synthetic spoken turn exercises Nova-3, shared chat inference, Aura-1 output, session history and visible browser controls. Synthetic browser checks cover explicit activation, transcript correction, playback interruption, microphone denial, shared conversation and desktop/mobile layout. Proper-name recognition remains a quality limitation: Aura-generated "Neuclias" speech was misheard during a live check, and Nova-3 keyterm prompting returned a provider validation error despite the current docs listing the parameter. The editable transcript lets the customer correct errors before a chat turn. Hardware microphone capture, silence/noise quality, physical-device behavior, sustained network reconnect, full report completion from voice, and true continuous full-duplex/barge-in are not established by these checks. No API key is sent to the browser.

**Gate:** a bounded real audio turn reaches the actual transcription/chat/speech providers and the UI exposes explicit, recoverable controls. Continuous full-duplex voice, proper-name correction and physical-device acceptance remain open capabilities, not claimed as complete.

### Phase 6 — Product polish and selected permitted bonuses

**Delivered:** eight-section report hierarchy, clickable evidence references, accessible empty/error/loading states, responsive layouts, a Print or save as PDF action using the browser's print dialog, and print-specific page styling. Saved history, a generated PDF download endpoint and multi-business dashboard remain deferred.

**Verify:** all eight report sections, evidence navigation, print action, print media layout, axe checks, mobile layout and production demo report. Browser automation verifies invoking `window.print()` and print CSS, not PDF bytes created by a specific browser. Saved-history ownership, persistence, deletion and multi-business behavior are not implemented.

**Gate:** report navigation, responsive/accessibility checks and print/save workflow pass in production browser tests. Deferred bonuses are described as deferred.

### Phase 7 — Security, regression and AI quality acceptance

**Delivered:** local security review, secret-shaped-value scan, per-guest voice request-limit regression and live source-grounded AI checks. The live company-answer evaluation caught unsupported “one-off” wording for custom-agent projects. The knowledge prompt now explicitly disallows one-off/one-time billing implications, and the live browser test asserts against that claim. The previous live response correctly declined exact price and discount requests, asked for missing business details, and resisted quoted prompt injection.

**Verify:** final production build, all automated tests, cross-business denial, OAuth state replay/expiry and same-origin/CSRF controls, model/tool injection boundaries, voice session isolation/rate limit, no raw sensitive server telemetry, and a project-file credential scan. The final production candidate passed a three-turn live service smoke, six browser AI-quality cases, synthetic voice-provider plus one full live audio turn, and one real multimodal demo analysis; all data were synthetic. Manual semantic review found one billing implication and the prompt/eval assertion were updated. This is a small coding-agent evaluation, not a calibrated or independent grader. The user-reported live Google listing still returns 429 with zero quota, and public deployment access/authorization has not been provided, so live Google and deployed-flow cases remain blocked.

**Gate:** local predeployment security/regression/AI-quality checks passed: 97 unit/integration and 60 desktop/mobile browser tests, lint/typecheck/build and separate real-provider smoke checks. The overall live Google/deployment gate remains blocked by external prerequisites. Automated accessibility/AI scores are not a blanket conformance claim.

### Phase 8 — Deployment, demonstration and handover

**Current status:** local setup, test commands and external blockers are documented in [Phase 8 handover](../docs/verification/phase-8-handover.md). No public deployment has been made. Production hosting, durable session/analysis storage, exact OAuth production origin, approved Business Profile API access and an authorized managed profile remain prerequisites.

**Deliver:** HTTPS deployment with exact Google callback origins, environment configuration, tested README, source/lockfile/migrations, phase verification records and a complete demonstration. Provide a reusable widget integration guide; actual `branvidia.com` installation requires its repository/deployment authorization.

**Verify:** fresh setup and production build; actual hosted OAuth callback; complete text and voice journeys on the deployed URL; known failure states; final repository/client/log/recording secret scan; README commands match execution. Show Google test-user restrictions if the app remains in Testing mode.

**Gate:** submission evidence demonstrates what actually works and exposes no keys/customer credentials. A hosted UI or a real AI call alone is insufficient to claim end-to-end GBP completion.

## 9. Data and security boundaries retained

Google keys/tokens and provider credentials remain server-side; only the selected transport's documented session exchange is exposed. The `business.manage` scope is broad while application actions remain analysis-only. Use ownership checks at every service boundary, not just hidden buttons.

The core audit processes Google sources transiently. GBP content restrictions mean indefinite raw review/photo snapshots or derived report history are not assumed permitted. Keep history/PDF behind a reviewed retention/distribution design; 30 days is a restriction, not general storage permission. Disable raw voice recording and minimize transcript retention. [GBP policies](https://developers.google.com/my-business/content/policies)

Raw source findings, customer consent and model outputs are different records. A model cannot authorize Google access, publish a response or declare a successful action. Generated artwork is never substituted for the real photos required by the assignment.

## 10. Deadline and change control

Voice is now part of the user's acceptance scope. It adds media transport, lifecycle, permissions and browser testing to the earlier estimate. A realistic initial engineering allowance is roughly 16–22 focused hours with usable credentials and Google access already available; this is an estimate, not guaranteed delivery or API-approval timing.

Prioritize the required live flow and working voice. Generate only the artwork the chosen UI needs. Defer optional dashboards/history/export before reducing required review/photo analysis, consent/security, voice functionality or verification. Avoid adding a second provider/voice implementation unless an explicit preflight failure requires a deliberate change.

An access blocker may prevent verified live GBP delivery by tomorrow regardless of application progress. Request company assistance immediately and arrange an authorized live test or revised demonstration time if necessary. Do not hide the blocker with test fixtures or claim that a mock suite proves the requested real integration.

## 11. Roles and deliverable status

Use the existing nine project agents for focused development/design/API/evaluation/review work with disjoint ownership and shared contracts. The primary agent integrates and owns phase gates. Backend/data and frontend coordinate voice integration; reviewer/QA verify its consent and lifecycle. Do not spawn nine simultaneous workers or add an autonomous runtime agent framework merely because coding roles exist.

This plan incorporates the company business report, the user's artifact, the actual assignment, live design references and current provider documentation. Phase records state what was implemented, exercised and left blocked. The Phase 4 demo report is not evidence of real Google review/photo analysis or API entitlement.

## Follow-up: live evidence and durable state

The live review/owner-media pipeline and encrypted persistent-volume SQLite are implemented. The earlier demo-only analysis and ephemeral-state limitations are superseded by `docs/verification/live-google-durable.md`. Single-process Node26 hosting is required; serverless/multi-instance is unsupported. Actual Google reads and the complete real-business analysis journey remain externally blocked by approval/quota and an authorized managed profile. Synthetic Google-boundary tests do not establish those entitlements.
