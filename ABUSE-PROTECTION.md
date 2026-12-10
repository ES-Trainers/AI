# Abuse and quota-exhaustion design (Cloudflare Free, 10,000 Neurons/day, no billing)

**The real risk:** the daily Neuron allowance is shared by every visitor. One abusive client could use it all. On the free plan that cannot cost you money, it just switches AI off until 00:00 UTC. The design goal is therefore: *spend Neurons only where the model adds value, and keep every important answer available when they run out.*

## Layers (cheapest and strongest first)
1. **No model call for most traffic.** Greetings, owner/founder, team size, refund and payment problems, contact, rules, privacy, fair play and similar verified policy topics are answered directly from `knowledge.json` (`AI_ROUTING=faq-first`, the default). Only open-ended or live-data questions reach the model. An allow-list of generic words decides confidence, so a stray keyword (for example "squad" inside a sponsorship question) goes to the model instead of being hijacked.
2. **Fixed refusals never reach the model:** off-topic, injection, secrets, private lookups, payment-record requests, internal-system probes.
3. **Per-IP limits:** 8/min, 60/hour (all requests) and 25 model answers/day per IP, per isolate. Over the cap the player still gets the FAQ answer.
4. **Circuit breaker:** after a quota error the model is not called again for 15 minutes (6 hours after a "plan" error) in that isolate: no repeated failing calls.
5. **Short answer cache** (10 min, 200 entries, only for first-turn questions without personal data or live data): repeat questions cost one call.
6. **Soft global cap** of 300 model calls per isolate per day, token cap of 450 per answer, 6-turn history window, 20 s timeout.
7. **Kill switch:** `AI_ENABLED="false"` => FAQ-only, zero usage, no redeploy of code.
8. Origin allow-list, 16 KB body limit, 1000-char messages, optional Rate Limiting binding.

## What this cannot do (be realistic)
- Counters live in isolate memory; multiple isolates and restarts reset them. A distributed or patient attacker can still exhaust the allowance. Origin is not authentication.
- Per-IP caps hurt shared networks (a college or café) if set too low.
- Free-plan Worker request limits (I believe 100,000 requests/day, not verified here) are a separate ceiling.

## Next steps, not implemented (need your approval; some need frontend changes)
- **Cloudflare Turnstile** (free): the page obtains a token, the Worker verifies it once and issues a short HMAC session token. This is the real bot filter. It needs a small frontend change (a widget) that I did not make, to keep the UI unchanged.
- A **WAF/Rate Limiting rule** works only on a zone you own (custom domain), not on `workers.dev`; free-plan rule limits should be checked first.
- A shared counter (Durable Object, or KV batching writes: KV's free write allowance is small) for a true global daily budget.
- Measure real Neurons per answer for the first week, then tune `AI_PER_IP_PER_DAY` and the soft cap.
