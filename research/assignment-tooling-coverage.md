# Full assignment tooling coverage

Updated 26 December 2026 after the second research pass. The assignment now has 12 selected skills installed across global and project scope, supported by nine project-specific coding agents and the existing design, React, review and deployment skills. This is a preparation record: application planning, stack selection and implementation have not started.

## What was added in this pass

Nine skills were added, including two authored for this project. Four new coding-agent roles extend the five previously configured roles. Existing skills were preserved.

| Added skill | Source | Coverage |
|---|---|---|
| `shadcn` | [Official shadcn/ui](https://github.com/shadcn-ui/ui/tree/7d685c2bd1f478c9227ccf762c5724d98d15bbcd/skills/shadcn) | Components, forms, dialogs, chat primitives, tokens and component composition |
| `accessibility` | [Addy Osmani's web-quality-skills](https://github.com/addyosmani/web-quality-skills/tree/afa8da942115f2961fdbfa80807ea0b232ff6c00/skills/accessibility) | Keyboard, focus, labels, contrast, assistive technology and manual verification |
| `api-design-principles` | [wshobson/agents](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/backend-development/skills/api-design-principles) | HTTP contracts, validation, errors, pagination and API documentation |
| `vitest` | [Anthony Fu's skills](https://github.com/antfu/skills/tree/33347c73b1227a4e15ee653fc4d617ac2e820b86/skills/vitest) | Unit/integration testing, mocks, fixtures and coverage |
| `promptfoo-provider-setup` | [Official Promptfoo](https://github.com/promptfoo/promptfoo/tree/9c63098f1b0f234de965f9ac3ac4e2b376a1443f/plugins/promptfoo/skills/promptfoo-provider-setup) | Connect an evaluation harness to real app/model contracts and distinguish transport failures |
| `promptfoo-evals` | [Official Promptfoo](https://github.com/promptfoo/promptfoo/tree/9c63098f1b0f234de965f9ac3ac4e2b376a1443f/plugins/promptfoo/skills/promptfoo-evals) | Grounded datasets, calibrated assertions, semantic rubrics and regression results |
| `create-readme` | [GitHub awesome-copilot collection](https://github.com/github/awesome-copilot/tree/72b50b3a8e3730d0d4f715cb8202740894414f74/skills/create-readme) | Submission setup, approach and usage documentation |
| `branvidia-data-reports` | Project-authored | Business-scoped history, data provenance, lifecycle and consistent PDF exports |
| `branvidia-quality-checks` | Project-authored | Assignment-specific unit/API/UI checks and honest AI/live-integration verification |

The first pass already installed `ai-sdk`, `playwright` and `branvidia-gbp-workflow`. Upstream skill bundles are in `~/.codex/skills`; the three Branvidia skills are in `.agents/skills/`. Exact revisions, installed hashes and local adjustments are recorded in the manifest and compatibility record.

## Capability coverage

| Assignment area | Skills/guidance available | Primary coding roles |
|---|---|---|
| Business discovery and company context | Business research, supplied brief, `branvidia-gbp-workflow`, `ai-sdk` | AI analysis, frontend |
| UI/UX and original visual design | Existing `frontend-design`, `design-taste-frontend`; new `shadcn` if selected | UX designer, frontend |
| Responsive controls and report layout | Existing React/composition guidance, shadcn and browser checks | Frontend, UX designer, QA |
| Accessibility | `accessibility`, existing `web-design-guidelines`, project quality checks, WAI references | UX designer, QA |
| Optional Google consent and OAuth | `branvidia-gbp-workflow`, official Google documentation, existing security review | Google integration, reviewer |
| Google accounts, locations, reviews and photos | GBP workflow, API contracts, normalized live/demo adapters | Google integration, backend/data |
| App API integration and errors | `api-design-principles`, GBP workflow, project contract tests | Backend/data, Google integration |
| Streaming chat and structured AI output | `ai-sdk`, GBP workflow | AI analysis |
| Review themes, sentiment and draft responses | GBP workflow, Promptfoo evals, project quality checks | AI analysis, AI evaluator |
| Photo inspection and evidence limits | GBP workflow, project quality checks and provider capability documentation | AI analysis, AI evaluator |
| Scoring and recommendations | Transparent heuristic/evidence guidance and unit/evaluation tests | AI analysis, AI evaluator, reviewer |
| Saved analyses and multiple businesses, if selected | `branvidia-data-reports`, ownership checks, existing security review | Backend/data, reviewer |
| PDF export, if selected | Data/report workflow, existing `pdf:pdf`, chosen export-library docs | Backend/data, QA, delivery |
| Regression and error-path testing | Vitest when suitable, Playwright/browser tools, quality checks | QA, backend/data |
| AI quality and evaluation integration | Promptfoo provider setup/evals, project quality checks | AI evaluator |
| Deployment and operational handover | Existing deployment skills, README skill, actual host/runtime docs | Delivery, reviewer |
| Submission and complete demo instructions | Brief, `create-readme`, verification evidence | Delivery, QA |

Every area has usable guidance. Skills supply instructions and references, not vendor credentials, API approval, a database service or a working application. Stack-specific packages and test runners remain choices for the later planning stage.

## Coding-agent team

| Role | Scope |
|---|---|
| `branvidia_ux_designer` — new | Interaction, consent clarity, accessibility and visual hierarchy |
| `branvidia_frontend` | Responsive implementation of chat, connection and reports |
| `branvidia_google_integration` | Google authorization and normalized read adapters |
| `branvidia_backend_data` — new | App APIs, analysis lifecycle, ownership, storage and exports |
| `branvidia_ai_analysis` | Chat and evidence-based review/photo/report generation |
| `branvidia_ai_evaluator` — new | Calibrated AI behaviour and grounding evaluations |
| `branvidia_qa` | Customer journey, responsiveness and failure-path verification |
| `branvidia_reviewer` | Correctness, data boundaries and assignment coverage |
| `branvidia_delivery` — new | Tested setup documentation, demo and deployment handover |

Definitions are `.codex/agents/*.toml`; root `AGENTS.md` routes tasks. They inherit the current model and permissions. Use only the roles needed for a task and remain within concurrency limits; nine definitions do not mean nine simultaneous workers or nine runtime application agents. The parent coordinates shared interfaces and integration.

## Research and selection evidence

The second pass checked the existing catalog, skills.sh listings, the AAS catalog, direct live upstream sources and relevant W3C, MDN, Google and OWASP references. Shortlisted SKILL.md guides were read before installation, and individual skills were installed at pinned revisions instead of whole marketplaces.

Source quality was checked alongside fit: Vercel, OpenAI, shadcn and Promptfoo are upstream project sources; GitHub hosts the README collection; the Vitest guide is Anthony Fu's generated reference; the API skill is community-maintained. The accessibility repository reported 3,373 stars when checked. Directory snapshots showed 53.4K Vitest installs and 20.6K README installs; these metrics are discovery signals, not correctness guarantees. [Vitest listing](https://www.skills.sh/antfu/skills/vitest), [README listing](https://www.skills.sh/github/awesome-copilot/create-readme), [accessibility repository](https://github.com/addyosmani/web-quality-skills)

The main changes from the earlier minimal set are persistent testing rather than only browser inspection, explicit component/a11y support, general API contracts, evaluation harness integration, data/export guidance and submission ownership. These additions cover implementation disciplines without writing an architecture or committing bonus features.

## Compatibility and usage limits

- **shadcn:** one unsupported `user-invocable` metadata key was removed after Codex's bundled validator rejected it. The instructions and component files are unchanged. Its CLI snippets and dynamic-context syntax were not executed during installation. Use it only if the chosen stack uses shadcn; component examples do not automatically prove accessibility. Do not expose private model reasoning through any activity UI.
- **Accessibility:** the upstream contrast table incorrectly used pixels for the 18/14 large-text thresholds. The local copy uses points, verified against W3C. A link to an optional, uninstalled sibling audit was removed; the skill's own references remain present. [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- **Vitest:** its reference guide was generated against 5.1.0-beta.1. This does not select or install that beta. Use the eventual project's stable/selected version and matching docs; React server-component coverage may require a browser/integration layer rather than unit tests alone.
- **API design:** examples are sketches. The skill does not require GraphQL, microservices, elaborate public versioning or a particular database. Some idempotent operations legitimately use POST. Do not echo secret/private values in error examples.
- **Promptfoo:** provider setup is installed with evals because evals links to its prerequisite guide. Skills are installed, not the CLI/runtime. Node 26.13.1 and npm 11.20.0 were present; the selected future package's engine requirement must still be checked. No model or grader was invoked. Hosted model/grader calls and remote validation can transmit data even with sharing disabled, so data destinations and costs must be authorized separately.
- **README:** documentation must reflect actual implemented features and tested commands. Reference examples or logo suggestions do not justify copying protected assets or exposing secrets.
- **Data/reports:** history, multiple businesses and PDF remain optional bonuses. The skill covers implementation quality if selected; it does not choose SQL, Supabase, Prisma, an ORM or a PDF library.

`research/skill-compatibility-adjustments.json` records original/installed hashes and the exact shadcn/accessibility changes.

## Candidates not added

Another broad visual-taste collection would duplicate existing skills. The official Next.js legacy reference pack is retired; use the chosen framework's version-matched docs. A second Python browser toolkit overlaps the existing browser support. A Playwright-MCP-specific test generator was skipped because that connector is not present.

No unverified Testing Library/MSW catalog copy was installed. Those libraries can still be used through their actual documentation if selected later. No paid accessibility account or hosted MCP was added. Community GBP marketing packs, publishing tools and unrelated Google Workspace skills do not implement the assignment's customer authorization flow and were not installed.

## Validation and remaining boundaries

The completed setup is checked for skill frontmatter, required agent fields, unique agent names, local reference resolution, and hashes. The two project workflows are also exercised through an independent instruction-based failure-case review. These checks validate tooling configuration and guidance; they are not application acceptance tests.

No application dependencies, model billing, Google credentials, Cloud project, database, deployment, evaluation dataset or implementation plan were created. Named agent auto-discovery, browser-binary readiness, model inference and live OAuth/GBP calls were not tested. Installed skills become available on the next turn; project-agent loading depends on the client/session, with instruction-based delegation available as documented.

The user has explicitly reserved implementation planning for the next stage. The stack, provider/model, selected bonuses, integration mode and delivery timing remain open for that discussion.
