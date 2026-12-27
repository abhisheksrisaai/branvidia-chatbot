# Phase 1 verification — PASS

Verified 26 December 2026. Scope: the production-served website, custom artwork, widget and workspace foundation. Phase 2 has not started.

## Tested source

No implementation commit was created. Source fingerprint (SHA-256 over sorted file paths and contents for `src/`, package manifests, Next/PostCSS configuration and the hero asset):

`e746657fcc3d19ec650d696b3250957680dc25c0c2b2427a7bd3bb076ef8b648`

Exact package versions and lockfile are included. Node 26.13.1 / npm 11.20.0; Next.js 16.5.3, React 19.3.1, Tailwind 4.3.5, Vitest 5.1.2, Playwright 1.66.1. Tests run in Chromium 161; mobile uses iPhone 13 viewport/device emulation in Chromium.

## Commands and outcomes

| Check                                    | Result                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| `npm ci`                                 | PASS: clean dependency installation; audit reports zero vulnerabilities      |
| `npm run lint`                           | PASS: zero warnings/errors, with `--max-warnings 0`                          |
| `npm run typecheck`                      | PASS                                                                         |
| `npm test`                               | PASS: 5 configuration-boundary cases                                         |
| `npm run build`                          | PASS: optimized production build, both routes prerendered                    |
| `npm run test:e2e`                       | PASS: 12 cases, 6 scenarios × desktop/mobile; final run 4.9 seconds          |
| Production startup                       | PASS: `next start`, ready locally at http://127.0.0.1:3000                   |
| Independent source and screenshot review | PASS for captured Phase 1 states; review was not a separate interactive test |

An initial URL refinement threw an unsanitized generic parser error for malformed input; it was corrected to return the same safe configuration error for invalid values. An early unused stylesheet import was removed. The first sandboxed Turbopack worker stalled and was stopped; the final build ran successfully with required process permissions. No failed gate was counted as a pass.

## Feature coverage

- Website hero, original generated artwork, image decode/rendering, reserved image geometry, maintained business copy, expertise/how-it-works anchor navigation and assistant CTA.
- Assistant launcher, named/described modal, tab focus containment, Escape dismissal, focus return and expansion into the workspace.
- Conversation view, starter prompts populating the draft, typing and draft preservation across Business/Report view changes. No message is sent and no canned response is generated.
- All five business fields shown as not provided, optional Google read-access information, explicit unavailable state, dismissal and focus return. No OAuth window or fake consent grant.
- Eight required report sections, honest no-analysis state, unavailable export disclosure.
- Disabled voice/send controls with visible explanations. No microphone capture or voice inference.
- Skip link, input/control names, current navigation state, view-change announcements, narrow 320px reflow, effective 200%-zoom layout at 640 CSS pixels, reduced-motion scrolling, 404 recovery and no uncaught page errors in the primary journey.
- Automated axe checks on website, workspace, Google dialog and report: zero violations for the selected WCAG A/AA rules. These scans and keyboard tests do not establish full WCAG conformance.
- Desktop/mobile screenshots visually inspected: no clipped text, horizontal overflow or obscured controls in the captured states.

Native browser toolbar zoom, physical mobile devices, Safari/Firefox, assistive-technology speech output and real mobile keyboards were not tested. The zoom regression simulates the effective layout viewport; it does not claim native browser zoom coverage. Image dimensions and rendered geometry were checked; no quantified Core Web Vitals score is claimed.

Supplemental production inspection passed: no browser console errors across website, widget, business/Google disclosure and report. The optimized hero was served as `image/webp` with HTTP 200. Verified response headers include `nosniff`, `DENY` framing and disabled camera/microphone permissions.

## Artifacts

- [Desktop website](phase-1-desktop-website.png)
- [Desktop workspace](phase-1-desktop-workspace.png)
- [Mobile website](phase-1-mobile-website.png)
- [Mobile workspace](phase-1-mobile-workspace.png)
- [Assistant widget](phase-1-desktop-widget.png)
- [Report outline](phase-1-desktop-report.png)
- Generated artwork and exact prompt/source: `public/visuals/conversation.png` and `public/visuals/manifest.json`.
- Playwright's local HTML report is generated at `playwright-report/index.html` (ignored by Git); traces are retained on failure.

## Preflight and remaining boundaries

| Integration                        | State                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Original image-generation tool     | Used successfully at build time; no customer data involved                                                   |
| Real text-model API                | Entitlement/billing unverified; not integrated or called in Phase 1                                          |
| Google OAuth / Business Profile    | Not integrated; approved GBP project and managed profile remain externally unavailable according to the user |
| Review/photo inference             | Not implemented; no report findings generated                                                                |
| Live voice                         | Not implemented; microphone explicitly disabled by current response policy                                   |
| Persistence / exports / deployment | Future phases; no database or public deployment created                                                      |

API integration tests and paid model evaluations are not applicable to this UI-only phase. No secrets were requested, embedded, logged or used by this foundation. No fixtures are shipped as a runtime integration fallback. Drafts are in-memory only. A live chatbot or full Google-to-report journey is not claimed by this pass.

Phase 1's current-scope production gate passes. Stop before Phase 2 as requested.
