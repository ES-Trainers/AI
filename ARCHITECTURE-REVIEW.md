# Architecture review and provider recommendation

## A. What was supplied, and what was not
Only `es-trainers-ai.html` (649 lines, ~186 KB, two base64 logos) was supplied. **Not supplied:** the previous Firebase Functions / Claude backend source, `SECURITY.md`, `DEPLOY.md`, test reports, the website source, the Apps Script, the existing Worker source. None of these were invented or "reproduced". Everything said about the old backend below is inferred from the frontend only.

## What currently works (verified by reading and by running the frontend in jsdom)
- A complete chat UI: launcher, dialog, bubbles, typing indicator, suggestion chips, support actions (mail / WhatsApp), error + retry, offline banner, 4-language welcome, mobile full-screen layout with keyboard handling.
- A **client-side rule engine** (preview mode, used when `API_URL` is empty): 4-language detection, weighted-regex intent classifier (~30 intents), follow-up rules, and written answers for registration, payments, refunds, rules, support. This is the only "knowledge" that exists, and it is reusable.
- A safe renderer (escape first, tiny allow-list, link host allow-list) and a strict response validator (`validateLive`): `ok:true`, reply 1..4000 chars, language in {en,hi,hinglish,gu}, `sig` = 64 lowercase hex, optional suggestions/actions/usedLiveData/dataAsOf.
- Request contract: `POST {messages:[{role,content,sig?}]}`; the last 12 turns are sent; assistant turns carry the server's `sig`. Error codes the UI understands: `rate_limited` (+`retryAfterSec`), `history_tampered`, `invalid_request`, `message_too_long`, `payload_too_large`, `auth_*`, `app_check_failed`, `timeout`/`network`.

## Documented / hooked but without source in this package
Claude API calls, Firebase Functions, ID-token verification, App Check enforcement, private player lookup, live Firestore reads, the **signing algorithm** (the frontend only checks that `sig` looks like SHA-256 hex; what was signed is unknown), redaction, rate limiting, and every previous test. Treat any past claim about them as unverified.

## What was reused / what changed
| Piece | Decision |
|---|---|
| Frontend UI, renderer, validator, request shape | Kept. 6 small edits (see CHANGES.md). |
| Rule engine (language, intents, answer texts) | Reused **verbatim**: extracted by script into `backend/src/engine.js` and now used server-side for language detection, topic classification, follow-ups and the FAQ fallback. |
| Signature protocol | Kept the same wire format, implemented for real: HMAC-SHA256 over (question, reply), checked on every assistant turn. |
| Claude / Firebase Functions backend | Replaced by a Cloudflare Worker with a provider interface (Workers AI now, OpenAI later). |
| Firebase Auth / App Check | Left in the frontend as disabled hooks. Phase 1 is public-information only. |

## Pipeline (per request)
origin + content-type + size checks -> rate limit -> JSON/shape validation -> **signature verification of every assistant turn** -> redaction/secret-blocking -> injection / probe / private-lookup / off-topic screening (no model call for these) -> intent + follow-up resolution -> **retrieval of only the relevant policy sections** (+ allow-listed public tournament records if live data is enabled) -> model call (timeout, small token cap) -> **server-side output validation** (script/language, links, emails, numbers must appear in the supplied facts, no internals) -> sign and return. Any failure at the model stage returns the written FAQ answer instead, never a fake AI answer.

## B. Provider recommendation (Cloudflare Workers AI)
**Recommended: `@cf/google/gemma-4-26b-a4b-it`.**

Evidence gathered on 24 Nov 2026 from Cloudflare's own pages:
- Free plan: 10,000 Neurons/day, hard stop afterwards (no billing without upgrading); resets 00:00 UTC. Text-generation rate limit for non-paid models: 300 requests/minute.
- Cloudflare's changelog of 28 Jul 2026 moved Kimi K2.6, Kimi K2.7 Code and GLM-5.2 to **paid-only** (403 / error 5035 on Free) and names `glm-4.7-flash`, `gemma-4-26b-a4b-it` and `nemotron-3-120b-a12b` among models still available on Free. Those three paid-only models are excluded.
- Gemma 4 26B A4B: 256k context, reasoning + function calling, listed "Zero data retention", unit price $0.10 / M input and $0.30 / M output tokens. At $0.011 per 1,000 Neurons that is roughly 9 Neurons per 1k input tokens and 27 per 1k output tokens (my arithmetic, not a Cloudflare figure).
- **Capacity estimate (derived, unmeasured):** a typical turn here is ~1,500 input tokens (instructions + retrieved policy + short history) and ~200 output tokens, about 19 Neurons, so very roughly 500 answers/day. If the model's reasoning tokens are billed as output, it could be several times fewer. Measure in the Workers AI dashboard during the first test day.

Why this one: a mid-size multilingual instruction-following model from a family Google presents as multilingual; low unit cost so the free allocation goes furthest; large context is not needed but harmless; still free-eligible after the July change.
**Not verified:** actual quality in Hindi, Hinglish and especially Gujarati, instruction-following under injection attempts, latency, and the exact request parameters Cloudflare accepts for this model (the code sends `max_completion_tokens` and `temperature` and handles both `response` and OpenAI-style `choices` outputs). The model catalog and free eligibility can change again: re-check before deploying. `MANUAL-STEPS.md` contains a 12-prompt quality check to run before go-live.
Fallbacks if quality is poor: `@cf/zai-org/glm-4.7-flash` or `@cf/nvidia/nemotron-3-120b-a12b` (both named as free-eligible on 28 Jul 2026; their Neuron cost and Indic quality were not evaluated). Change `AI_MODEL`; no code change.

**Gemini free tier was not evaluated**, because Cloudflare looks feasible and you asked not to switch providers silently. If you ever consider it: free-tier terms and quotas change often and, as far as I know, free-tier prompts can be used by Google to improve its products, which matters for a support bot. Verify before choosing.

**OpenAI later:** `AI_PROVIDER=openai` + `wrangler secret put OPENAI_API_KEY`. The adapter exists and is unit-tested against a mocked `fetch` only. UI, retrieval, guards and signing do not change.
