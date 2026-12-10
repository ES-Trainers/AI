# Local setup (no accounts, no network services, no cost)

Requirements: Node 20+ (tested on 22).

```bash
cd backend
npm install            # dev dependency: jsdom only (frontend tests). The Worker itself has zero runtime dependencies.
npm test               # builds knowledge.generated.js first, then 127 offline tests (mock model, synthetic data)
npm run build:knowledge  # after editing ../knowledge/knowledge.json
```

Optional: run in the real Workers runtime locally (downloads wrangler; needs internet; no Cloudflare login needed for this):
```bash
mkdir /tmp/wr && cd /tmp/wr && npm init -y && npm i wrangler@4
# create wrangler.toml with: main = "<path>/backend/src/index.js", compatibility_date, [vars] SIGNING_SECRET (32+ chars), ALLOWED_ORIGINS, AI_ENABLED="false"
npx wrangler dev --local --port 8799
node <path>/backend/tools/local-integration.mjs
```
`AI_ENABLED="false"` is required locally: there is no AI binding offline, so you test FAQ mode, signing, CORS and limits.

Try the page: open `frontend/es-trainers-ai.html` in a browser. With `API_URL:""` it runs in preview mode on its built-in rule engine.
To point it at a local Worker, temporarily add `window.ES_AI_CONFIG={API_URL:"http://localhost:8799/api/chat"}` before the script and run `wrangler dev` with `ALLOW_LOCALHOST="true"` and a localhost origin you serve the page from.

To change an answer: edit `knowledge/knowledge.json` only, then `npm run build:knowledge`. `backend/src/engine.js` (classifier only) can be regenerated with `python3 backend/tools/extract-engine.py frontend/es-trainers-ai.original.html backend/src/engine.js`.
