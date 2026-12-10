# Test report v0.2 (26 Nov 2026)

Three separate categories. Nothing in category C was run.

## A. Offline automated tests, MOCK model, synthetic data: 127 run, 126 passed, 0 failed, 1 skipped
`cd backend && npm test` (Node 22, node:test; builds the knowledge module first). behavior 36, security 13, provider 7, frontend 4 (jsdom), regression 67 (66 passed, 1 skipped).
The skipped test is **`/health` byte-for-byte**: it needs the real production response in `tests/health.contract.json`, which has not been provided. **Preserving the exact existing `/health` response is therefore NOT verified.** The placeholder only proves the route answers 200 and that `/` is 404.

| Review item | Result | Coverage |
|---|---|---|
| 1a Owner/founder/manager | pass | 9 phrasings in 4 languages: verified entry, no model call, no invented name; model-invented names are a known gap under `ai-first` routing (documented) |
| 1b Roman-Hindi team size | pass | 7 phrasings + EN/HI regression |
| 1c Refund timing/status | pass | 10 phrasings in 3 languages; no invented day counts; text assertions |
| 1d Admin payment records | pass | 13 refusals (EN/Hinglish/HI/GU), 4 negative controls |
| 3 Knowledge vs official pages | partial | 14 key-fact assertions + build-time validation; **the comparison itself was done by reading, not by a program** (KNOWLEDGE-REVIEW.md) |
| 4 Single source of truth | pass | hash check, end-to-end edit test on a temp Worker copy, invalid-JSON rejection, no answer text imported from engine.js, no stale wording, no personal contact details |
| 5 Firestore mapping | pass (synthetic) | IST/12-hour formatting, 48 h deadline, status/slots/full/conflict, fee/prize rules, started tournaments dropped, ordering, `bgmi-test-*` hidden, real Firestore value types, disabled by default |
| 6 Abuse protection | pass (mock) | FAQ-first uses zero model calls, circuit breaker after quota error, per-IP AI cap, cache, kill switch present in config |
| 9 Frontend preserved | pass (jsdom) | real page renders live reply, signed history round-trips, validator accepts every response shape; **no visual or mobile test** |
| Original 18-point list | pass | unchanged from v0.1 (languages, off-topic, injection, follow-ups, grounding, privacy, no writes, invalid input, rate limit, provider failure, secrets) |

Defects the new tests found and I fixed during this round: "squad" inside a sponsorship question was being answered with the team-size text (fixed with a content-word confidence check); "How do I check my team name?" read as a private-status request (v0.1 fix retained); inflected words ("cancels") defeated the confidence check (stemming added).

## B. Real Workers runtime (`wrangler dev --local`, workerd): 8 checks, 8 passed
Re-run on the v0.2 code with `AI_ENABLED="false"`: FAQ reply with 64-hex signature and CORS; signed history verifies via Web Crypto; forged history rejected; injection refused; off-topic refused; bad origin 403; rate limit trips; root 404. The new v0.2 behaviors (owner, team size, refund, payment records, knowledge build) were **not** added to this script and were only tested in category A.

## C. NOT executed
- Any real Workers AI call: model quality (Hindi/Hinglish/Gujarati), injection resistance, real Neuron cost per answer, accepted parameters, real quota-error text.
- Any read of the real `bgmi-firebase` data or Security Rules; the field mapping is unverified against real documents.
- Real browser, mobile layout, accessibility.
- Deployed-Worker tests, multi-isolate behavior, Turnstile (not built), OpenAI (mock only).
- Native-speaker review of Hindi/Gujarati text.
- Byte-for-byte `/health` (see above).
