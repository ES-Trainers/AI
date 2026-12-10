# Deploying to `es-trainers-backend` (DO NOT DO until you approve)

Nothing here has been run against your account. Order matters. Stop at any step that does not match.

1. **Do not touch `estrainers-razorpay-webhook`.** Deploy only to `es-trainers-backend`. Check you are in the right Worker before every command.
2. **Preserve `/health`.** Open the current `es-trainers-backend` code in the dashboard, copy its `/health` handler (and its exact response) into `backend/src/health.js`, replacing the placeholder. The placeholder returns `{"ok":true}` only because the real one was not supplied. Then fill `backend/tests/health.contract.json` with the real status, content-type and exact body: `npm test` will compare byte-for-byte (the test is SKIPPED, and reported as not verified, until you do). Confirm root still returns 404.
3. **Merge config by hand** from `wrangler.example.toml` (the `[ai]` binding and `[vars]`). Do not replace your config wholesale. Keep `FIRESTORE_LIVE="false"` for the first deployment and `AI_ROUTING="faq-first"` (saves free Neurons, see ABUSE-PROTECTION.md).
4. **Set the signing secret** (random, 32+ chars, never in git): `openssl rand -hex 32` then `npx wrangler secret put SIGNING_SECRET`. No Authorization/API key for any AI vendor is needed for Workers AI.
5. **Confirm you are on the Workers Free plan with no payment method**, and note that Workers AI stops at 10,000 Neurons/day on Free.
6. **Set `ALLOWED_ORIGINS`** to the exact origin(s) hosting the chat page (scheme + host, no path). The default is `https://estrainers.in` and `https://www.estrainers.in`. If the page is hosted elsewhere (for example a GitHub Pages project URL), add it.
7. `npx wrangler deploy --dry-run` first and read the output; then deploy only after your explicit go-ahead.
8. **Validate before connecting the UI:** `GET /health` unchanged; `POST /api/chat` from a terminal and from the page's origin; run the 12-prompt quality check in `MANUAL-STEPS.md`; watch the Neuron counter.
9. Only then set `API_URL` in the page to `https://<worker>.<subdomain>.workers.dev/api/chat` and publish the page (separate approval).
10. **Rollback:** set `AI_ENABLED="false"` (FAQ-only, zero AI usage) or set the page's `API_URL` back to `""`; or roll back the Worker version in the dashboard.
