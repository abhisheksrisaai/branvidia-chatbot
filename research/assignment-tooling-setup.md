# Assignment skills and agents: initial pass

This records the first setup pass. The current expanded inventory, coverage and validation are in [Full assignment tooling coverage](assignment-tooling-coverage.md).

Prepared 26 December 2026. The assignment can be supported with two additional official skills, one focused project skill and five project agents; the existing UI, React, PDF, security-review and deployment skills cover the remaining work. This setup installs development guidance, not a running application or approved Google API access.

## Research and selection

The task is a customer-facing chatbot that understands a business, requests optional Google authorization and produces an AI Business Profile audit with review/photo insights. Tooling was selected against those capabilities rather than installing broad collections.

Research included the existing local catalog, the skills.sh leaderboard, official repositories, an AAS catalog search/comparison, current Codex agent documentation and Google API documentation. Full shortlisted skill guides were read. Catalog visibility/popularity was treated as a discovery signal, not proof of correctness. Third-party skill instructions remain subordinate to the user's choices and execution permissions.

## Installed skills

| Skill | Location | Purpose and source |
|---|---|---|
| `ai-sdk` | `~/.codex/skills/ai-sdk/` | Streaming chatbot, typed AI output, provider adapters and model/tool handling. [Official Vercel repository](https://github.com/vercel/ai/tree/731e76e439cce73d988f1bfee2e9ceea47f5e802/skills/ai-sdk) |
| `playwright` | `~/.codex/skills/playwright/` | Browser-based journey, visual and responsive checks. [Official OpenAI repository](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/playwright) |
| `branvidia-gbp-workflow` | `.agents/skills/branvidia-gbp-workflow/` | Assignment-specific consent, live/demo Google adapters, grounded review/photo analysis, score semantics and reporting. Authored locally from the supplied brief and official Google guidance. |

Both upstream installs were pinned to the repository revisions linked above. The AI SDK skill's previously listed `skills/use-ai-sdk` path returned 404; the live repository tree confirmed its current `skills/ai-sdk` path before installation.

The AI SDK skill is useful if the eventual implementation uses TypeScript. It does not settle the user's model/provider choice, authorize paid API usage or require AI Gateway. Read version-matched package docs during implementation. DevTools can capture prompts and model data; enable only deliberately for suitable local fixtures.

The Playwright skill provides a CLI wrapper and references. Node and npx are available. Its wrapper invokes `npx --package @playwright/cli`; installing the skill does not itself install or verify browser binaries, and no browser was launched for this setup. Select available browser tooling according to the session's instructions. Persistent regression tests can be implemented separately when needed.

## Existing skills retained

| Capability | Already available |
|---|---|
| Professional, original UI | `frontend-design`, `design-taste-frontend` |
| React component quality | `vercel-react-best-practices`, `vercel-composition-patterns` |
| Accessibility and interface review | `web-design-guidelines` |
| PDF reading/report artifacts | `pdf:pdf` |
| Correctness and security review | `review`, `review-security` |
| Deployment when implementation is ready | `deploy-to-vercel`, `deploy-with-vercel` |
| Research and agent configuration | `deep-research`, `create-subagent`, `skill-creator` |

`meeting-notes-and-actions` remains installed from the user's earlier request; it is not a dependency for this application. No existing skills were replaced.

## Project agents

| Agent | File | Responsibility |
|---|---|---|
| `branvidia_frontend` | `.codex/agents/branvidia-frontend.toml` | Chat, opt-in, connection, progress and report UX |
| `branvidia_google_integration` | `.codex/agents/branvidia-google-integration.toml` | Server-side OAuth, account/location selection, normalized live/demo read adapters |
| `branvidia_ai_analysis` | `.codex/agents/branvidia-ai-analysis.toml` | Business discovery, structured AI analysis and evidence-linked findings |
| `branvidia_qa` | `.codex/agents/branvidia-qa.toml` | Journey checks, cancellation/errors, responsiveness and submission readiness |
| `branvidia_reviewer` | `.codex/agents/branvidia-reviewer.toml` | Assignment coverage, correctness, authorization boundaries and unsupported AI claims |

The root `AGENTS.md` routes work to these roles and assigns shared-contract coordination to the parent. These are coding-assistant roles, not five runtime agents embedded in the chatbot. Files use the currently documented standalone TOML schema: name, description and developer instructions. Models and permissions inherit from the parent; no global Codex configuration was changed. [Codex custom agent documentation](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agents)

The local `create-subagent` skill still describes Cursor Markdown locations. Current official Codex documentation specifies `.codex/agents/*.toml`, which is the format installed here. If a session cannot select custom agent types directly, its parent can read a definition and delegate the instructions to the available subagent tool. File installation and parsing do not prove native UI discovery or a named runtime invocation.

## Why other candidates were not installed

- **Obsolete Next.js reference packs:** the official next-skills repository says general best-practice knowledge moved to framework-bundled docs. Use the selected framework version's documentation. Cache-adoption/migration workflows are not needed yet. [Official migration notice](https://github.com/vercel-labs/next-skills)
- **Second browser toolkit:** Anthropic webapp-testing was reviewed, but overlaps the chosen Playwright/browser workflow and adds Python runtime setup. Its generic network-idle recommendation is also poorly suited to persistent streaming. [Reviewed source](https://github.com/anthropics/skills/tree/main/skills/webapp-testing)
- **Community GBP/SEO packs:** candidates focused on competitor audits, publishing or broader marketing systems rather than implementing this app. Some introduced unrelated providers or unsupported ranking claims. The local workflow uses official Google guidance instead. This is a selection decision, not a claim that every community skill is unsafe.
- **Generic auth packs:** existing secure implementation/review guidance plus a Google-specific workflow is a closer fit than adding another broad identity framework.
- **Google Workspace/Calendar skills:** operating the assistant's connected Google account is different from building customer OAuth and Business Profile integration. These do not give the future app API access.
- **Database-specific skills:** no application database has been selected or initialized. Choose storage appropriate to saved analyses if that bonus is implemented; an extra database vendor is not an assignment requirement.

## Google facts that affect implementation

Live access requires an approved Cloud project and an authorized owner/manager. Current application prerequisites include managing an active, verified profile for 60+ days with a business website. OAuth alone does not meet these prerequisites. Google has no GBP sandbox; labelled fixtures are appropriate for the brief's explicitly permitted demo mode. [Prerequisites](https://developers.google.com/my-business/content/prereqs), [setup](https://developers.google.com/my-business/content/basic-setup)

Use a supported OAuth library, server-side tokens, exact registered redirects and session-bound state. Google login identity and permission to access business records are separate. Explain the actual requested scope; `business.manage` is broad even when application behaviour is limited to analysis. The assignment does not need real profile changes or posted review responses. [OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server)

Review and media retrieval are paginated. Preserve collection coverage and source IDs. Images must actually reach a vision-capable model before claiming visual inspection; otherwise label analysis as metadata-only. Use representative photos and avoid invented ranking weights. The app's score is a heuristic, not Google's score. [Reviews API](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list), [media API](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.media/list), [photo guidance](https://support.google.com/business/answer/6103862), [local visibility guidance](https://support.google.com/business/answer/7091)

## Verification and limits

The three new skills pass the bundled skill validator. The five agent files parse as TOML, contain required fields, have unique role names and intentionally omit model/permission overrides. Referenced local files and skill metadata are checked. `research/assignment-tooling-manifest.json` records installed files and hashes.

No application source, dependency stack, Cloud project, OAuth app, Business Profile connection or deployment was created. No credentials were requested or configured. Application runtime, live Google calls, model inference and browser-binary readiness remain untested. New skills become available on the next turn; custom-agent discovery may require a fresh session depending on the client.

## Unresolved

The eventual stack, model/provider, storage and hosting choices remain open. Live Google credentials/API approval and a profile the user may manage remain external prerequisites. These do not block designing the permitted demo experience. The supplied assignment has no deadline, so delivery timing must come from the user or company.
