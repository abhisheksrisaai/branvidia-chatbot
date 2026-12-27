# UX enhancement pass

The Branvidia visual identity is preserved. There are no new runtime dependencies or environment variable renames. Dockerfile, Railway DOCKERFILE builder, node:26-alpine, /data and OAuth redirect URIs are unchanged.

## Requested behavior

| Item | Implementation |
| --- | --- |
| 1. Wayfinding | Persistent six-step workspace indicator derives from server context, connection, selection and shared analysis state. Checked completed steps, aria-current current step, muted future steps. One sticky workflow action bar chooses review, connection, analysis or report. |
| 2. Connect choice | Live and demo radio cards, consequences, live-only consent, Continue and Back. Google permission is accurately explained in ordinary language; the scope identifier is absent from customer copy. |
| 3. Disabled reasons | Adjacent explanations cover workflow loading/busy, confirmation, connection consent, selection and transcript sending. |
| 4. Intake | Starter chips send immediately in widget and workspace. Extracted details form an editable in-conversation card. Explicit confirmation posts all five fields through the existing contract. Business-type quick replies appear for relevant actual assistant questions. |
| 5. Review | Confirmed-edit warning, required inline field messages, aria-invalid/describedby and first-invalid focus. Explicit customer confirmation is retained. |
| 6. Picker | Native keyboard-operable radio cards with title, category when available, address, source and placeholder avatar. Single accessible account is selected automatically. Category is an optional additive location field; unknown categories are labelled unavailable. |
| 7. Progress | Shared provider keeps polling across views. Server stages follow actual work: queued/profile/reviews/photos/report. Optional server startedAt supports elapsed time. Report skeletons, polite stage announcements, Stop analysis and away-view ready indicators are present. No synthetic progress delays. |
| 8. Report | Readiness ring with assessed coverage in its accessible label; up to three actual problems and next actions, no new inference. Sticky observer section navigation offsets beneath the action bar. Labelled evidence chips open the collapsed appendix, focus targets and return to findings. Reply copy feedback has a selectable-text fallback. Existing impact/effort text becomes badges. Download is the primary export; Print is secondary. |
| 9. Saved | Fourth workspace view groups immutable guest-owned snapshots by business, displays source/score/count/date and supports filtering/open/delete. Profile changes fetch the selected profile's latest saved report or show a clear link to Saved. |
| 10. Errors | Customer sentence precedes collapsed technical details for Google errors; server error codes and behavior are unchanged. |
| 11. Homepage | Concrete Business Profile outcome copy, one hero workspace CTA, reduced duplicated navigation, real conversation-card link. |
| 12. Mobile | Compact stepper, four view tabs, sticky action and composer, visualViewport-aware chat height, single business column, no duplicate side panel or footer navigation. |
| 13. Voice | Recording timer/state, Stop and review, editable transcript and explicit Send/Cancel preserve the existing voice contracts. |
| 14. Accessibility | Label associations, native radio keyboard behavior, dialog focus return, evidence focus/back navigation, reduced motion and automated axe coverage. |

Added a branded SVG browser-tab icon at src/app/icon.svg in response to the browser screenshot showing the generic globe.

## Verification and evidence

Baseline:127 unit/integration and66 browser tests. Updated unit/integration suite:129 passed. Full updated browser suite:80 passed, zero skipped, zero flaky. Production desktop/mobile suite includes the previous regression areas plus starter intake, choice dialog, picker cards, stepper/action state, completion while away, report summary/copy/evidence focus, Saved businesses, mobile sticky composer and icon metadata. No tests intentionally skipped. Typecheck, lint and production build passed.

The fresh-browser scripted walkthrough (`tests/live/ux-journey.mjs`) uses fictional business input and actual configured Cloudflare inference. It covered homepage entry, vague chat, inline validation, explicit confirmation, demo choice/picker, analysis while away, report readiness, copy feedback, valid PDF download and two businesses in Saved. See ux/live-walkthrough.json. Demo data never substitutes a failed live read. Original backend ownership, optional opt-in, unconfirmed409, typed-yes limitation and evidence validation remain covered by existing tests.

Desktop and390px mobile screenshots under ux/: homepage, validation, intake, connect-choice, profile-cards, analysis, ready-away, report and saved. Additional workflow screenshots at ux-desktop-ready.png, ux-mobile-ready.png, ux-desktop-saved.png and ux-mobile-saved.png use labelled synthetic network fixtures.

The final browser run also caught and resolved mobile voice-panel clipping after the keyboard-aware chat height change. Mobile voice controls now use a bounded viewport panel.

## Scope limits

Google OAuth/account review still needs the legitimate authorized account and approved API quota to establish actual live Google reads. The new consent/error/picker interactions have synthetic browser coverage; no real customer credentials or Google records were used in the fresh-browser walkthrough. Physical mobile keyboard and screen-reader conformance are not established by Chromium emulation/axe. Voice recording UI is browser-tested with synthetic media; the current pass did not open a physical microphone.

Per the user's later direction, Railway deployment and build-log verification are their responsibility. This work preserves the Docker setup and prepares the GitHub update; it does not claim a newly verified Railway deployment or Node26 build log. Live URL: https://branvidia-chatbot-production.up.railway.app.
