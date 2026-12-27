# Cloudflare live model checks — 27 December 2026

Scope: one user's Cloudflare account, bounded synthetic inputs, no Google Business Profile data. Credentials were read only from ignored `.env.local`. Account ID and token are intentionally omitted.

| Capability | Live result | Evidence and limit |
| --- | --- | --- |
| Gemma 4 26B text | Pass | Direct Chat Completions returned the expected fruit-shop sentence. A 100-token cap produced only reasoning and `finish_reason: length`; 512 allowed a visible answer. |
| Website chatbot | Pass | Three real model turns through the production Next.js app saved all five business fields, corrected the name, required explicit customer confirmation and continued after declining Google. This is a bounded synthetic service smoke, not broad output evaluation. |
| Gemma 4 vision | Pass | A synthetic image containing two red circles returned `2`. This proves the image request path, not review/photo analysis quality. |
| Aura 1 speech output | Pass | REST API returned 18,338 bytes of `audio/mpeg`. Playback quality was not assessed. |
| Flux speech input | Pass with qualification | A direct WebSocket emitted `StartOfTurn`, `Update` and `EndOfTurn`. The first synthetic phrase misheard “fruit” as “road”; a clearer phrase with the documented `keyterm=fruit` hint was transcribed exactly. A voice conversation in the site is not yet implemented. |

Deterministic gates after the provider integration: lint, typecheck, 23 unit/integration checks, production build, and desktop/mobile browser checks. The browser suite uses synthetic intercepted responses and must not be counted as live inference. See the command results in the project handover and run these checks again after future changes.

The live checks do not establish production latency, audio playback quality, robustness across accents/noise, photo audit accuracy, model quota capacity, or Google authorization. Cloudflare's [Workers AI REST guide](https://developers.cloudflare.com/workers-ai/get-started/rest-api/), [Gemma model page](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/), [Aura model page](https://developers.cloudflare.com/workers-ai/models/aura-1/) and [Flux model page](https://developers.cloudflare.com/workers-ai/models/flux/) document these model surfaces. Cloudflare's [WebSocket guide](https://developers.cloudflare.com/ai-gateway/usage/websockets-api/realtime-api/) documents realtime Deepgram access.
