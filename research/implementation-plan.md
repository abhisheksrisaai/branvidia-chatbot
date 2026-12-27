# Branvidia AI chatbot and Google Business Profile audit: implementation plan

The latest execution phases, voice scope, visual direction and specific model recommendations are in [the phased implementation plan](phased-implementation-plan.md). That update supersedes this document's tentative provider choice and initial timeline; the assignment/API/data mapping below remains reference material.

Prepared: 26 December 2026. Delivery target supplied by the user: end of 27 December 2026. Status: planning only; no application has been initialized.

Build a professional chatbot-led product using real AI inference, real Google authorization and real authorized Business Profile data. The principal delivery risk is external access: the user currently has neither an approved GBP API project nor a profile they own or manage, so Branvidia's assistance is needed for a verified live demonstration by the deadline.

## 1. Requirements and interpretation

The source of truth is [the supplied assignment](<Branvidia Internship Task.pdf>), particularly sections 3–9 and 11–13. The user's subsequent conversation with the company raises the acceptance target to a genuinely working live integration. Mock data remains appropriate for isolated automated tests, but will not satisfy live product acceptance or silently replace a failed integration.

The PDF permits any suitable stack and an AI/LLM API; it does not mandate an AI provider. The stack below is a recommendation, not an additional assignment rule. Using real credentials means server-side environment/secret configuration; the PDF expressly prohibits exposing, hard-coding or submitting them.

### Requirement coverage

| Assignment section | Planned implementation | Acceptance evidence |
|---|---|---|
| 1–2: objective and main task | Chatbot-led discovery and authorized GBP audit | Complete real customer journey |
| 3: UI/UX | Original branded, responsive chat and insights workspace; complete loading/error/empty states | Desktop/mobile and keyboard checks |
| 4: required flow | Preserve all ten stages in order; location selection/confirmation refine the connection step | Recorded walkthrough |
| 5: chatbot | Natural conversation; name, category, offer, target customers and goals; optional connection | Actual streamed model responses and editable context |
| 6: Google connection | Real Google-hosted OAuth, server callback, scope check and accessible business/location reads | Authorized account and actual returned profile |
| 7: AI optimization | Profile, review and image analysis, gaps, practical recommendations and score/summary | Source-linked findings from real API/model calls |
| 8: report | All eight named report sections | Rendered report with evidence/coverage |
| 9: demo | Demonstrate the working live experience | Recorded and/or supervised live run |
| 10: bonuses | Numeric score and draft responses included; storage/PDF/dashboard conditional after core | Explicit completed-versus-deferred list |
| 11: technology | One typed full-stack application and real APIs | Reproducible source and build |
| 12: submission | Source, README setup/approach, complete flow/analysis demonstration; live link when available | Clean installation, build and handover |
| 13: evaluation | Tests and manual evidence mapped to functionality, design, opt-in, AI, Google, security and documentation | Verification record with untested paths disclosed |

Some bonus wording repeats core requirements. Draft review responses and photo improvement suggestions stay in the required report. A numeric score is useful, but the brief allows an overall summary instead. Saved analyses, PDF download and a multiple-business dashboard remain genuine optional additions.

## 2. Delivery scope

### Required release

- A Branvidia website surface with a working chat launcher and a professional expanded workspace.
- Real streamed AI chat grounded in approved company facts and the customer's confirmed business context.
- Conversational collection and editing of all five required business fields.
- Clear, optional, contextual consent before Google authorization and before sending relevant Google data to the disclosed AI processor.
- Real Google sign-in/authorization, business and location selection, profile preview and reconnect/disconnect.
- Actual retrieval of profile fields, reviews and available merchant/customer photos, with pagination and explicit sampling limits.
- Actual review analysis and image inspection using a model that supports images.
- A validated, evidence-linked report with all eight required sections, draft review responses and actionable next steps.
- Responsive layouts, accessible controls and recovery states.
- Secure source, tested setup instructions and a truthful end-to-end demonstration.

Deliver a reusable `BranvidiaChatWidget` component and expanded workspace, demonstrated in an original hosted website surface. With authorized access, mount the component in Branvidia's actual website layout rather than rebuilding the company site. Installation on `branvidia.com` specifically needs its repository/deployment access and callback-domain configuration. A separate hosted evaluation URL can demonstrate real APIs, but must not be described as already installed on the company domain. Google authorization should use a proper top-level redirect/approved return flow rather than a lookalike credential form or fragile third-party iframe login.

### Secondary scope

Add PDF export only after core live acceptance and applicable Google data handling are resolved. Add saved reports/history or a dashboard only if time and policy permit. Selecting among locations the customer can manage is part of correct live operation; it does not require building the optional dashboard.

Recommendations and editable reply drafts fulfil the optimization task. Live profile edits, posting review replies, bookings, WhatsApp campaigns, payments, SEO crawlers and recreating the full Neuclias product are outside this release. There will be no model-controlled write action hidden behind the broad Google OAuth scope.

## 3. Recommended technology stack

| Layer | Recommendation | Reason |
|---|---|---|
| Web application | Next.js App Router, React, TypeScript; latest patched stable supported release | One codebase for website, chat UI and server endpoints |
| Runtime/package management | Deployment-supported Node LTS, preferably 24.x; npm and committed lockfile | Reproducible setup; avoid global machine changes |
| UI | Tailwind CSS, selected shadcn/ui primitives, Lucide icons | Consistent forms/dialogs/states with original visual design |
| Chat and AI | Vercel AI SDK and direct provider adapter | Streaming, tools, image input and structured outputs |
| Proposed AI provider | A paid Gemini API project with a verified stable multimodal model | One provider can handle chat, review interpretation and image analysis |
| Validation | Zod schemas shared between boundaries | Typed intake, tools, normalized data and report validation |
| Authentication | Better Auth with Google provider and database-backed sessions/accounts | Established OAuth/session handling with incremental consent support |
| Google data access | Server-side documented GBP REST APIs using the auth layer's access tokens | Clear read-only integration; no Maps scraping |
| Database | Managed PostgreSQL, proposed Neon; Drizzle ORM/migrations | Sessions, consent, customer-provided intake and minimal operational records |
| Analysis execution | One bounded, awaited Node request that streams stage events | Deadline-conscious implementation without an extra worker service |
| Testing | Vitest, Playwright Test/browser checks, axe-core where useful; bounded Promptfoo evals | Unit/API/UI/model-quality coverage |
| Hosting | Vercel with separate development/production secrets | Straightforward HTTPS hosting for app and callback |
| Optional PDF | `@react-pdf/renderer` from the same validated report | Downloadable document without a separate Chromium service |

Pin exact stable versions after checking package compatibility at initialization. Do not copy canary, release-candidate or beta versions merely because documentation examples use them. The existing machine's Node version need not be changed globally.

Gemini is a proposed implementation choice, not a company requirement. If Branvidia supplies a different suitable provider, use its AI SDK adapter with the same report contracts. Freeze actual model IDs after checking account availability, image input, structured outputs, latency and successful smoke requests. No API Gateway account, model training, vector database or autonomous multi-agent runtime is necessary.

Use a provider/project configuration suitable for customer data. In Google's current terms, unpaid and paid Gemini processing differ; do not assume a free key is suitable for private business/review data. Confirm permitted processing and data destinations before the live run. [Gemini processing terms](https://aistudio.google.com/docs/terms), [model capabilities](https://aistudio.google.com/docs/models), [image input](https://aistudio.google.com/docs/image-understanding), [AI SDK structured output](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data)

## 4. External setup and the critical access gate

### Needed from the application owner/company

1. A Google Cloud project approved for Business Profile APIs, or confirmation of an existing approved project Branvidia can authorize us to use.
2. An OAuth web client configured for the development and deployed callback URLs. Access should be granted through appropriate project permissions or secure secret provisioning, not password sharing.
3. A real business owner/manager who can authorize access to a verified profile and participate in the acceptance test. The user does not currently have such a profile.
4. A real AI API credential with suitable quota/data terms and an agreed spending limit.
5. Database and deployment access for the selected services, if the hosted release is required; authorized access to the actual company website repository/deployment if installation on `branvidia.com` is expected.

GBP is not enabled by a generic API key: it needs OAuth credentials, per-customer authorization and project approval. A Maps/Places key is not a substitute. Current prerequisites require applicants to manage a verified profile active for 60+ days with a representative website. There is no GBP sandbox, and creating a fake listing is not an acceptable test strategy. [Google prerequisites](https://developers.google.com/my-business/content/prereqs), [basic setup](https://developers.google.com/my-business/content/basic-setup)

**Deadline consequence:** submitting a new access application cannot be treated as guaranteed approval by tomorrow. Ask Branvidia for existing approved project access and a real test business immediately. We can develop real integrations while access is pending, but cannot truthfully mark real profile retrieval or live end-to-end acceptance complete until access works.

Suggested request to the company, for the user to send: “To demonstrate the complete live flow by tomorrow, could you provide access to a GBP-API-approved Google Cloud project, an OAuth client for our callback URLs, and an authorized business owner/manager who can connect a real profile? I do not currently manage an eligible profile. I will keep all credentials out of the repository and submission.” No message has been sent.

For an External/Testing OAuth app, add the actual evaluator/owner to its test-user list. Testing mode and a publicly verified app are separate release states; additional-scope refresh tokens can expire after seven days in testing. Document reconnect behaviour and never claim broad public launch readiness from a test-user run. [Google production readiness](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview)

## 5. UI/UX specification

### Visual direction

Use an original Branvidia-oriented interface: restrained violet accents, light readable surfaces, dark neutral text, consistent controls and useful evidence displays. Proposed starting tokens: violet `#4F18B4`, text `#17131F`, background `#F7F7FB`, white surfaces, teal `#087E71`, amber `#B45309`, error `#B42318`. Verify contrast in actual combinations; these are design proposals, not a conformance claim.

Use one coherent type family or a deliberate heading/body pair, clear sentence-case labels, a small spacing scale, restrained borders and purposeful motion. Charts must communicate actual data; no invented growth metrics or decorative analytics. Avoid copying Branvidia's existing site/dashboard or Google's Business Profile UI.

### Customer flow

```mermaid
flowchart TD
    A[Website] --> B[Branvidia AI chatbot]
    B --> C[Understand and confirm business]
    C --> D{Customer opts in?}
    D -->|No| E[Continue ordinary chat]
    D -->|Yes| F[Real Google authorization]
    F --> G[Choose authorized Business Profile]
    G --> H[Review available profile and analysis scope]
    H --> I[AI analysis]
    I --> J[Review and photo analysis]
    J --> K[Optimization suggestions]
    K --> L[Final AI report and follow-up chat]
```

| Screen/state | Main content | Main action and exit condition |
|---|---|---|
| Website entry | Concise company context, chat launcher and prominent assistant entry | Open the real chat workspace |
| Discovery chat | Natural messages, suggested replies and progressively filled business summary | All five business fields confirmed |
| Business summary | Name, category, offer, audience and goals with edit controls | Confirm context; ask a missing question when needed |
| Opt-in card | Data accessed, purpose, AI processor disclosure and optionality | Explicit connect or continue without connecting |
| Google authorization | Google's genuine hosted authorization UI | Return with validated authorization or a cancellation/error |
| Location selection | Actual accessible accounts/locations, available labels and addresses | Select an authorized location |
| Profile preview | Returned business fields, source/time and available review/photo coverage | Start analysis of the selected business |
| Analysis workspace | Actual stage status and bounded progress, chat/context retained | Complete, partial result or recoverable error |
| Report workspace | Score/summary, eight named sections, evidence links and draft replies | Inspect recommendations and ask follow-up questions |
| Connection controls | Connected account, permission status and disconnect action | Clear/revoke connection without implying Google listing deletion |

**Desktop:** a chat column beside an adaptable business/insights panel; report view can expand with section navigation. **Mobile:** a single primary view with clear chat/report navigation, preserved state and a composer that stays usable above the keyboard. The customer must not face a login/dashboard wall before discovery.

Consent copy must explain that business information, review text and selected photos will be processed by the named AI service. The documented `business.manage` permission is broad even though this app performs reads; do not label the scope itself “read-only.” Declining preserves ordinary chat and never produces a claimed GBP audit.

Accessibility acceptance: keyboard-complete flow, labelled inputs/errors/icons, visible focus, correct dialog focus/escape/return, text equivalents for scores/sentiment, reduced motion, zoom support and polite completed-turn/status announcements rather than every streamed token. [WAI dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

## 6. Chatbot behaviour and business knowledge

Use a small curated, source-linked company knowledge file based on approved research. Recheck prices/contact details before release. Answer about Branvidia's services and Neuclias without inventing guarantees or confusing subscription plans with custom agent/service quotes. The assignment does not require crawling the entire company site at runtime.

The real model should ask concise follow-up questions, infer candidate values from natural language and ask the customer to confirm the structured summary. Avoid repeatedly asking questions already answered. Handle corrections, irrelevant questions, uncertainty and switching between company enquiries and the profile audit.

Allow only narrow tools such as proposing business-context updates, presenting the connection invitation and requesting current authorized analysis context. The model cannot grant consent, initiate Google permissions on its own, claim a successful connection, or access another business by supplying an ID. Every server action checks the actual session and flow state.

Stream actual model text with stop/retry behaviour. Use bounded conversation context; do not persist Google review/report content through general chat logging. Follow-up discussion uses current-session evidence and must distinguish customer-supplied context from verified tool results. No fabricated “thinking” steps or private model reasoning appear in the UI.

## 7. Google integration design

Use Better Auth consistently for Google OAuth and token lifecycle rather than two competing refresh implementations. Configure database-backed sessions/state, exact trusted origins/callback URLs and `account.encryptOAuthTokens: true`. Keep account cookies containing provider tokens disabled. Use server-side token retrieval with the owned account record and block browser-facing provider-token retrieval routes using the selected version's supported controls. Verify this in tests. [Better Auth Google](https://better-auth.com/docs/authentication/google), [OAuth/scopes](https://better-auth.com/docs/concepts/oauth), [token encryption options](https://better-auth.com/docs/reference/options)

Start as a guest with a signed/secure session and customer-provided intake. After explicit opt-in, request Google identity scopes needed for app identity plus `https://www.googleapis.com/auth/business.manage`. Bind the callback to the initiating session/consent and transfer only that guest's context to the authenticated user. For later scope grants, use the library's incremental linking flow. Verify actual granted scopes and treat account identity, project approval and location ownership as separate checks.

Required adapters:

| Data | Documented API family |
|---|---|
| Managed accounts | `mybusinessaccountmanagement.googleapis.com/v1/accounts` |
| Account locations | `mybusinessbusinessinformation.googleapis.com/v1/accounts/{id}/locations` with read mask |
| Location detail | `mybusinessbusinessinformation.googleapis.com/v1/locations/{id}` with read mask |
| Reviews | `mybusiness.googleapis.com/v4/accounts/{id}/locations/{id}/reviews` |
| Merchant photos/media | `mybusiness.googleapis.com/v4/accounts/{id}/locations/{id}/media` |
| Customer media, when available | Corresponding `media/customers` method |

Use stable documented methods intentionally; an advertised Reviews alpha is not an automatic upgrade. Preserve pagination and attribution. Merchant media alone is not all customer photos; profile fields can also differ from current Maps presentation. [Accounts](https://developers.google.com/my-business/reference/accountmanagement/rest/v1/accounts/list), [locations](https://developers.google.com/my-business/reference/businessinformation/rest/v1/accounts.locations/list), [reviews](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list), [media](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.media/list)

Normalize source IDs, fields, collection time, expected/fetched totals, skipped items and completeness. Initial operational limits can be up to 200 recent reviews and 12 accessible photos per analysis; these are application budgets, not Google limits. Show sampling before analysis and in the report. Revisit limits after measured latency/cost. Zero reviews/photos is a valid empty state, not fake content or a failed business.

## 8. Real analysis pipeline

1. Validate session, confirmed context, recorded consent and ownership of the selected location.
2. Fetch fresh profile fields; collect paginated reviews and media within disclosed bounds.
3. Minimize reviewer identifiers and unnecessary personal data. Keep source references needed for evidence without sending emails/tokens to the model.
4. Run deterministic completeness checks on observed fields. Distinguish missing from unavailable or not applicable.
5. Ask the model to identify review themes, positive feedback, recurring complaints, sentiment and practical response drafts, with supporting review IDs and sample counts.
6. Fetch permitted image bytes through a restricted server adapter with destination/redirect, MIME, size and timeout checks; send real images to the vision model. Limit concurrency and total bytes. An inaccessible photo gets an unavailable state, never a quality judgment.
7. Generate structured findings and prioritized suggestions. Validate every reported evidence ID against fetched inputs. Reject invalid output or retry once within budget; never fill gaps with invented results.
8. Calculate the disclosed application score deterministically from observed checks, then compile the final report and emit completion.

Photo insights should cover relevant categories, representative content, focus/lighting, duplication or obvious presentation issues only where supported by actual inspected images. If a photo type was not observed in a sample, say that; do not assert it is absent from the full listing. Avoid identity recognition or medical conclusions. [Google photo guidance](https://support.google.com/business/answer/6103862)

Use a real streamed/awaited server request with events such as stage started, stage completed, partial warning, report ready and run failed. Do not return an HTTP success then launch an unawaited promise. Target a bounded run inside the verified hosting duration, with per-provider deadlines, limited retries for transient failures and explicit cancellation. Browser interruption cancels or marks the request interrupted; the UI offers a fresh run rather than claiming background completion/resume. Larger durable jobs are a later extension, not an untested overnight dependency. [Hosting duration](https://vercel.com/docs/functions/configuring-functions/duration)

Initial performance budget: target completion within 120 seconds for the disclosed sample, enforce a shared 150-second application deadline and configure a supported host duration with headroom. These are proposed acceptance targets to measure, not latency guarantees. Per-call timeouts and retry backoff must fit inside that shared budget. If measured latency cannot meet it, reduce the explicitly offered sample or adopt a tested durable job implementation before claiming larger-scope support; never silently drop evidence or claim browser-independent execution.

### Score proposal

“Branvidia profile readiness score,” versioned and explicitly not an official Google score or ranking prediction. Proposed dimensions: observed information completeness 40%, description/category/service clarity 20%, review engagement 20%, photo coverage/presentation 20%. Avoid treating a poor customer rating itself as a missing optimization field.

For observable checks, calculate weighted satisfied points over applicable observed points. Display evidence coverage separately. Unknown inputs are excluded and lower coverage; if coverage is inadequate, return “insufficient evidence” or a provisional summary instead of a confident number. Freeze and test the exact rubric before release. AI does not invent the numeric score.

### Mandatory report sections

1. **Business Overview** — confirmed goals and identity; selected source/location.
2. **Google Business Profile Review** — observed fields, completeness and limitations.
3. **Customer Review Insights** — themes/sentiment, evidence and sample coverage.
4. **Photo Insights** — inspected items, evidence, unavailable items and relevant opportunities.
5. **Problems Identified** — prioritized, evidenced gaps without unsupported claims.
6. **AI Optimization Suggestions** — specific action, reason, impact/effort and applicable evidence.
7. **Suggested Review Responses** — editable drafts; no publication or invented promises.
8. **Suggested Next Steps** — clear owner actions and what to review first.

Add source/collection time, sample counts, score explanation and limitations around these sections. Do not expose internal prompts or hidden model reasoning.

## 9. Application structure and contracts

Proposed modules: `app` for pages/routes, `components/chat`, `components/business`, `components/report`, `lib/auth`, `lib/google`, `lib/ai`, `lib/analysis`, `lib/db`, `lib/validation`, `content/branvidia`, and `tests`. Keep secrets and provider modules server-only.

| App boundary | Purpose |
|---|---|
| `POST /api/chat` | Validate guest/user request, stream real assistant output |
| `POST /api/business-context` | Validate and confirm customer-provided intake |
| `POST /api/consents` | Record user decision, disclosure version and context |
| Library-managed auth routes | Google start/callback/session; block unnecessary token-exposure endpoints |
| `GET /api/google/accounts` | Return only the current user's accessible accounts |
| `GET /api/google/locations` | Return owned/authorized location choices |
| `GET /api/google/profile` | Fetch authorized preview and source/coverage |
| `POST /api/analyses` | Validate scope, prevent duplicate active runs and stream actual analysis stages/report |
| `POST /api/google/disconnect` | Revoke/unlink credentials and clear appropriate local connection state |
| Optional report export/history routes | Added only with ownership and data-policy checks |

Request contracts use schemas, sanitized error codes/messages and request IDs. Server session identity always wins over client user/account/location claims. Limit body/image sizes, model context, concurrent runs and retry counts; use persistent rate limits appropriate to anonymous and authenticated access. Start with conservative configurable limits, then verify provider quota and the agreed budget.

Core database records: auth users/sessions/provider accounts, guest intake, business-context confirmation, versioned consent, minimal location references where needed, analysis run IDs/status/timestamps and usage counters. Do not store raw Google reviews/photos by default. A progress record must not imply that a report is persisted or resumable.

## 10. Data handling, history and PDF gate

Google's GBP content-storage policy permits only limited temporary caching for project performance, with a maximum of 30 days, security requirements and restrictions on manipulating/aggregating stored content. This is not blanket permission to retain complete snapshots or reports for 30 days. Derived outputs and transfers need review too. [GBP policy](https://developers.google.com/my-business/content/policies), [Google user-data policy](https://developers.google.com/terms/api-services-user-data-policy)

For the deadline release, prefer transient source processing and active-session report presentation; disable raw payload logging, prompt/response telemetry and persistent image uploads/caches by default. Store customer-created intake, consent and minimal operational metadata separately from Google-returned content. Explicit opt-in does not override provider terms.

Before shipping saved report/history or exports containing Google data, confirm the precise permitted retention, derived-data handling and distribution design with the application owner against applicable policies. Do not promise indefinite history. Keep these bonuses behind a feature gate while unresolved; this does not remove any core analysis/report requirement.

If PDF is approved and time remains, generate it from the same validated current report, not another AI call or refreshed Google snapshot. Test long text, Unicode, page breaks, evidence labels and source attribution. Keep it owner-scoped and avoid logging or indefinitely retaining generated files. [React PDF Node rendering](https://react-pdf.org/docs/v4/node)

## 11. Security and failure handling

- Server-only environment secrets: AI key, Google client secret, auth secret and database URL. Public-facing config contains no tokens/provider credentials.
- `.env.example` contains variable names/placeholders; real `.env.local` is ignored. Production secrets belong in the hosting secret store. Scan working tree, built client assets and Git history before submission.
- Secure, HttpOnly session cookies; trusted-origin and CSRF checks; supported OAuth state handling and exact redirects. Preserve refresh tokens when providers omit a new token; reconnect cleanly on revocation.
- Object-level ownership on all accounts, locations, analysis/status and optional export/history boundaries. Never trust client IDs as proof of permission.
- Treat review text, images and returned content as untrusted data. Restrict tools, escape rendered text/Markdown and prohibit unsafe HTML or arbitrary URL fetches.
- Restrict model budgets and anonymous abuse. No hidden analytics/remote evaluation uploads of customer data. Logs contain identifiers/status/timing, not secrets or full review/photo/chat payloads.

| Condition | Customer-facing behaviour |
|---|---|
| Google declined/cancelled | Return to chat with context preserved |
| Missing scope | Explain required permission; allow reconnect or ordinary chat |
| Project not approved | Explain live integration availability honestly; no fixture fallback |
| No managed profile | Explain that an authorized owner/manager account is needed |
| Access revoked | End fetch, clear unusable connection and offer reconnect |
| No reviews/photos | Show empty state and relevant next steps |
| Some pages/images unavailable | Preserve usable findings with coverage warnings |
| Rate limit/network timeout | Bounded retry; then a clear retry-later state |
| Invalid/model-failed analysis | Preserve confirmed context; show failed/partial stage and retry |
| Interrupted request | State interruption; do not claim the audit completed |

## 12. Verification and definition of done

### Automated checks

- Type checking, linting and production build.
- Unit tests for intake/schema validation, normalization, pagination, observed/unknown checks, scoring and evidence-ID validation.
- Integration tests for consent enforcement, OAuth callback errors, ownership denial, partial data, rate limits, model failure and secret-free error responses.
- Browser tests for discovery, opt-out, connection return, selection, genuine stage transitions and all report sections; mobile keyboard/focus/error states.
- Small, budgeted AI evaluation set with synthetic known sources and known-good/bad controls. Schema validity is not semantic quality. Run real model checks before claiming quality; Promptfoo is optional if direct fixtures suffice.

### Live acceptance — separate and mandatory for the clarified target

1. Real key produces an actual assistant response.
2. Customer confirms the five business fields and explicitly opts in.
3. Google-hosted OAuth completes for an authorized test user; the server verifies permission.
4. Actual account/location/profile data is retrieved through an approved project.
5. Real available reviews and actual accessible images reach the analysis pipeline.
6. Real model output produces evidence-linked insights and all eight report sections.
7. Numeric score/summary and limitations accurately reflect the inspected scope.
8. Deployed callback, reconnect/disconnect, desktop and mobile are tested.
9. No secrets appear in repository, client bundles, logs, screenshots or submission.
10. README and demo describe observed behaviour and remaining constraints accurately.

Fixtures can test inaccessible-profile and other negative cases; they cannot replace items 3–6. If the real authorized business has no photos/reviews, report the true empty state and arrange an additional authorized profile to demonstrate the required review/vision capabilities where feasible.

## 13. Execution order and deadline budget

These are approximate focused engineering effort bands, not guarantees of external approval or elapsed delivery time. Start access requests immediately; reserve the last portion of tomorrow for live verification and packaging, not feature additions.

| Stage | Indicative effort | Exit condition |
|---|---:|---|
| A. Access and live preflight | First hour; external approval may take longer | Real AI smoke response; approved-project/profile availability established; OAuth configuration known |
| B. Foundation and design system | 1–2 hours | Typed app, original shell, secret handling, auth/database foundation and basic responsive components |
| C. Live chat and confirmed intake | 2 hours | Real streamed chat, company grounding, editable five-field summary and opt-out |
| D. OAuth and profile reads | 2–3 hours | Real consent/callback, account/location selection and source preview |
| E. Review/vision analysis and report | 3–4 hours | Actual review/image inference, validated eight-section report and tested rubric |
| F. Quality and live deployment | 2–3 hours | Failure paths, responsive/accessibility checks, deployed end-to-end verification |
| G. Handover | 1 hour | Clean source, tested README, demonstration recording and known-limits record |

Stages B–F can overlap in limited independent tracks after interfaces are agreed. Credentials/profile approval remain the critical path. If they are unavailable, continue implementing real adapters and tests, but report live acceptance as blocked; do not relabel a fixture run as a fully working integration. Agree a revised live demonstration arrangement with Branvidia if access cannot be supplied in time.

Bonuses begin only after required live checks pass and policy questions are resolved. No optional dashboard/history work should displace review/photo analysis, error handling or documentation before tomorrow's deadline.

## 14. Agent responsibilities

The primary agent owns architecture/contracts, integration, scope and the final acceptance record. Use the configured specialists for bounded work: UX designer for screens/states; frontend for implementation; Google integration for consent/read adapters; backend/data for auth-bound contracts and permitted storage; AI analysis for prompts/vision/report; evaluator for grounded cases; QA for end-to-end behaviour; reviewer for correctness/secrets/ownership; delivery for README/demo/deployment handover. Run only a few concurrently with disjoint file ownership and shared schemas agreed first.

Installed skills guide the work but do not replace version checks, tests or the user's later decisions. These coding agents are development roles; the application needs one controlled chatbot/analysis pipeline rather than nine autonomous customer-facing agents.

## 15. Submission package

- Source repository with lockfile, migrations, `.env.example` and no credentials.
- README: setup/run/build/test commands, architecture/approach, required accounts/scopes, live-mode configuration, exact integration status, data handling and limitations.
- A complete demonstration of real discovery, opt-in, Google connection, profile retrieval, review/image analysis and report.
- Hosted link if available and verified; state OAuth test-user restrictions accurately.
- Verification record separating static/fixture tests, actual model checks and real Google acceptance.
- Optional PDF/history/multi-business features listed only if completed and permitted.
- Maintainer handover explaining where to configure/rotate credentials securely. No real API keys, OAuth secrets, refresh tokens or customer credentials are submitted in code, README, recordings or attachments.

## Open items before building

The deadline is known; Google access and a real authorized business are not available yet. The proposed stack/provider requires confirmation only where Branvidia supplies a different environment, credentials or constraints. Hosting/database ownership and API budget also need to be established before provisioning paid services. None of those accounts or services have been created by this planning task.
