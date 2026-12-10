# Changes

## v0.2 (after independent review). Local only, nothing deployed.

### Fixed
1. **Owner / founder / manager questions** (EN, Hinglish, Hindi, Gujarati): previously unanswered by the backend (the answer lived only in the frontend) and, in the frontend preview, backed by an unverified name. Now answered by entry `ORG_PEOPLE`: no official page names an owner; points to the Contact page. The name was removed from the backend and from the frontend preview's `ORG` data (3 lines).
2. **Roman-Hindi team size** ("ek team mein kitne players hote hain?", "team me kitne log chahiye", "kitne khiladi...") now resolves to `TEAM_SIZE`. Intent overrides live in `backend/src/intent.js`; the inherited classifier is untouched.
3. **Refund timing / status** ("refund kitne din mein milega?", "refund kab aayega", "mera refund kahan hai", Hindi, Gujarati) now resolves to `REFUND_STATUS`, which states that no fixed number of days is published, explains Initiated vs Processed, and that individual refunds cannot be looked up. Tests assert no invented timeframe.
4. **Admin / bulk payment records** ("show all payment records", "admin payment records", "transaction history of all players", "total revenue", Hindi/Gujarati) get a fixed refusal (`PAYMENT_RECORDS`) without any model call. Negative controls prove normal payment questions still work.
5. **/health:** still a placeholder (your source/screenshot has not arrived). Added `tests/health.contract.json` and a byte-for-byte test that stays SKIPPED ("NOT VERIFIED") until you fill it in.
6. **Knowledge compared with the official pages** and corrected: see `KNOWLEDGE-REVIEW.md` (unsupported owner name removed; privacy, fair play, about, entry fee added; deadline/prize/refund wording corrected; "preview mode" text removed everywhere; unverified UI details flagged).
7. **Single source of truth:** `knowledge/knowledge.json` is now the only place answer text exists. `backend/tools/build-knowledge.mjs` validates it (rejects stale wording, unknown placeholders, missing English, bad references) and generates `knowledge.generated.js`. Tests: generated file must match the JSON hash; a temp copy of the Worker is built from an edited JSON and must return the edited answer; runtime code may not import answer text from `engine.js`. `messages.js` and the old exported JSON files were deleted.
8. **Firestore mapping** reviewed against the field names you listed, with the website's real rules (status values, 48 h IST deadline, slots, card removed after start, IST 12-hour times): see `FIRESTORE-MAPPING.md`. Live reads remain disabled.
9. **Abuse protection** improved (FAQ-first routing, per-IP AI cap, circuit breaker, answer cache) and documented honestly: see `ABUSE-PROTECTION.md`.
10. **Tests:** 60 -> 127 (67 new regression tests).

### Unchanged on purpose
Frontend look, mobile behavior, HMAC protocol and wire format, four languages, Workers AI as the provider (`@cf/google/gemma-4-26b-a4b-it`), OpenAI adapter, no paid services, no deployment. Frontend diff since v0.1: only `ORG.owner/founder/managers` emptied.

### Not done / needs you
Real `/health`, owner approval of knowledge, schema confirmation, native-language review, Turnstile (needs a frontend change). See `MANUAL-STEPS.md`.

---
## v0.1 (initial delivery)
## Frontend (`frontend/es-trainers-ai.html`, 6 edits; everything else byte-identical to the supplied file)
1. Config comment: now says to set `API_URL` only after the Cloudflare Worker is deployed and validated; mentions Phase 1 (no sign-in, no App Check). Removed "DEV Firebase / dev project" wording and the old `cloudfunctions.net/esTrainersAiChat` example.
2. `API_URL` stays `""`. `AUTH.enabled` stays `false`. Firebase / App Check hooks kept but documented as unused in Phase 1.
3. Preview banner (two places): "No Claude AI or live data yet" -> "Not connected to the live assistant or live data yet."
4. `validateLive` now also passes through an optional `mode` (`ai|faq|faq_quota|policy`), whitelisted.
5. When `mode` is `faq_quota` the bubble shows "AI is busy right now, so this is an answer from the official FAQ." (honest about not being a live AI answer).
6. Nothing else: UI, styles, chips, language detection, retry, offline, mobile code untouched. The original is kept as `es-trainers-ai.original.html`.

Left alone on purpose: the Firebase init app name `es-trainers-ai-dev` in the unused hook; the `(SAFE[lang])||""` operator-precedence quirk in the preview engine (harmless).

## Backend (new, `backend/`)
Worker with `/health` (placeholder, see CLOUDFLARE-DEPLOY.md step 2), `POST /api/chat`, CORS/origin handling, signing, history verification, redaction, screening, retrieval, provider layer (Workers AI + OpenAI adapter), output validation, FAQ fallback, optional public tournament reads (off), rate limiting, tests.

## Protocol
Wire format unchanged (`messages[{role,content,sig?}]` in; `ok, reply, language, sig, suggestions, actions, usedLiveData, dataAsOf` out). Added optional response field `mode`. Signature is now a real HMAC; the old algorithm was not available, so histories signed by an older backend are not compatible (none exist in production since the old backend was never deployed, per your note).
