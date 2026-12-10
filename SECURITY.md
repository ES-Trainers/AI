# Security and privacy (Phase 1: public-information assistant)

The previous `SECURITY.md` was not supplied, so this document is written from the delivered code and does not restate any older claim.

## Boundaries by design
- **No private data path.** The Worker holds no Firebase credentials, no service account, no Razorpay or Apps Script URL/secret, and cannot write anything. Source scans in the tests enforce this.
- **Optional public reads only**, off by default (`FIRESTORE_LIVE=false`): one credential-free `GET` to the public `tournaments` collection through the Firestore REST API. If your Security Rules do not allow public reads, the call fails and the assistant says live data is unavailable (fail closed). Only allow-listed fields are kept; documents with ids starting `bgmi-test-` (any case) are dropped before the model or the player sees them.
- **No actions.** The model cannot call tools, write data, send mail or open links for the user.
- **Private player lookup is not implemented** and the UI hides sign-in. "What is my team's payment status?" gets a fixed answer pointing to the confirmation email, the registration page and support.

## Controls implemented (all tested offline)
| Threat | Control |
|---|---|
| Forged conversation history / role injection | Browser may only send `user` and `assistant` roles; every assistant turn needs an HMAC-SHA256 (Web Crypto) bound to the question it answered; unknown keys rejected; system text is never built from browser input. |
| Prompt injection / jailbreak / "act like ChatGPT" | Multilingual pattern screening answers with a fixed refusal **without calling the model**; model is told context and user text are data; output is validated afterwards. |
| Off-topic use | Intent + keyword + off-topic hints; general-BGMI/gaming tips and unrelated topics get a fixed refusal; the prompt forbids using model knowledge as ES Trainers rules. |
| Hallucinated facts | Only retrieved sections are provided; every number >= 2 digits in the reply must appear in the supplied facts or the question; links/emails limited to the official ones; "live-only" topics (tournament info, prize pool, timings, results) are never sent to the model when live data is missing. |
| Sensitive input | OTP/password/PIN/CVV, Luhn-valid card numbers: message refused unprocessed. Phones, emails, payment ids, 8+ digit numbers are replaced with placeholders before inference. |
| Leakage | Replies mentioning prompts, keys, firebase, cloudflare, model names, html, or foreign links are rejected. Responses carry no stack traces. Logs hold event name, mode, language and timing only. |
| Abuse | Origin allow-list (browser CORS), 8 req/min and 60 req/hour per IP **per isolate**, soft per-isolate AI cap, optional Rate Limiting binding, 16 KB body limit, 12 turns, 1000 chars/message, AI timeout, FAQ fallback. |

## Added in v0.2
- Requests for payment ledgers, "all payments", other teams' payments, collected amounts or revenue (EN/Hinglish/Hindi/Gujarati) get a fixed refusal with no model call; ordinary questions such as "are all payments refunded if you cancel?" are not blocked (tested both ways).
- The assistant never names an owner, founder or manager: no official page does (see KNOWLEDGE-REVIEW.md).
- Quota-exhaustion protections: see ABUSE-PROTECTION.md.

## What this does NOT guarantee
- **Redaction is regex-based.** It will miss unusual formats (names, addresses, spaced-out digits, other languages' number words) and can over-redact. Do not describe it as complete.
- **Origin is not authentication.** Any script can send a fake `Origin`; it only stops other websites' browsers.
- **Rate limits are per isolate and reset** (see KNOWN-LIMITATIONS.md). They slow one abuser; they do not stop a distributed one. No CAPTCHA/Turnstile is in place.
- **Signatures prove a reply came from this server, not that it is fresh.** A valid (question, reply) pair can be replayed; that exposes nothing new.
- **Output checks are structural.** A fluent, wrong sentence that contains no new number or link can pass (for example a wrong deadline described in words). That is why live-only facts bypass the model when live data is missing, and why the FAQ-only switch exists.
- **Model-level injection resistance is unmeasured** with the real model (no real provider test was run).
- Workers AI lists "zero data retention" for the recommended model on its model page; this was read, not independently verified. Redaction still runs first.

## Secrets
`SIGNING_SECRET` only, set with `wrangler secret put`. Missing or shorter than 32 chars => the Worker returns 503 and answers nothing. Rotating it invalidates open chats' history (users see "start a New Chat"). No AI vendor key exists for Workers AI. `OPENAI_API_KEY` would be a Worker secret, never in the page or `API_URL`.
