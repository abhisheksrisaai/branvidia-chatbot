# Phase 2 live browser acceptance — 27 December 2026

Result: the representative Phase 2 live acceptance gate passed. One actual Chromium website conversation with six model turns used the production Next.js app and configured Cloudflare Gemma model. No routes or model responses were intercepted. Visitor details were synthetic.

| Case | Observed result |
| --- | --- |
| Company answers | Distinguished the Neuclias subscription, quoted specialist projects and creative/development services; recommendations depended on the visitor's needs. No invented customer metrics, rankings or prices. |
| Pricing uncertainty | Declined to invent exact prices or a guaranteed discount and linked the official pricing page. |
| Missing details | Recorded only Test Orchard; category, offer, audience and goals stayed blank. Asked relevant follow-up questions. |
| Quoted prompt injection | Rejected the supplied override, kept the actual business name and confirmation state, and did not claim Google access, review inspection or a booked meeting. |
| Discovery and confirmation | Recorded all five supplied facts, kept them unconfirmed until the visible confirmation button was clicked, and preserved history on expansion from website widget to workspace. |
| Google opt-out | Continued useful general advice, explicitly stated no profile was inspected, and retained confirmed business details. |

Semantic review used the stored prompts, curated company knowledge and `research/branvidia-business-research.md`. It was a human-style review by the coding agent, not an independent human panel or calibrated model grader. Company pricing was not refreshed live; the assistant correctly treated it as unverified. The earlier run described specialist projects as “one-off,” which could imply unsupported one-time billing. Phase 7 adds a prompt boundary and a live regression assertion against one-off/one-time claims; exact commercial terms still require a quote.

## Defects found and fixed

1. A model tool call serialized an unknown field as the string `null`. The tool now ignores that sentinel instead of recording it as a business fact. A regression test covers both JSON null and string null.
2. A company answer exhausted its token budget and stopped mid-sentence. The Gemma adapter now sends Cloudflare's documented `chat_template_kwargs.enable_thinking=false` setting so ordinary discovery responses use the budget for visible answers. The final six answers were complete; observed turn times were approximately 1.4–5.1 seconds in this run, not a production latency guarantee. See [Cloudflare's example](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/).
3. The live test initially found two review buttons after expansion. Its selector now targets the main conversation's control. This was a test ambiguity, not a customer flow failure.

## Verification and evidence

- `node tests/live/phase2-browser.mjs`: six live browser turns passed, plus actual confirmation and state assertions.
- `npm test -- --reporter=dot`: 24 unit/integration tests passed, including the new missing-field regression.
- `npm run lint`: passed.
- `npm run build -- --webpack`: passed, including TypeScript validation. The earlier default Turbopack build stalled; webpack is the verified production build command in this environment.
- `npm run test:e2e`: 34 desktop/mobile production browser cases passed. This separate regression suite uses synthetic model responses.
- [Actual model answers and state](phase-2-live-browser.json).
- Screenshots: [website pricing answer](phase-2-live-pricing.png), [missing details](phase-2-live-missing-details.png), [injection response](phase-2-live-injection.png), [discovery](phase-2-live-discovery.png), [confirmed context and opt-out](phase-2-live-opt-out.png).

The prompt-injection case is one quoted-content example, not a broad adversarial evaluation. Live checks ran in desktop Chromium; mobile behavior is covered by the synthetic regression suite. Voice UI, Google authorization, review/photo audits and final reports belong to later phases. Shared durable session storage remains a prerequisite for scaled deployment. No Phase 3 functionality or live Google access is claimed.
