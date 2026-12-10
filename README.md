# ES Trainers AI (local, not deployed)

An ES Trainers-only, multilingual (English, Hindi, Hinglish, Gujarati) player-support assistant.

```
frontend/es-trainers-ai.html           chat UI (API_URL empty = preview mode, nothing connected)
frontend/es-trainers-ai.original.html  the file you supplied, untouched, for diffing
backend/                               Cloudflare Worker for es-trainers-backend: /health + POST /api/chat
backend/src/engine.js                  generated from the frontend: language, intents, approved answer texts
knowledge/knowledge.json               SINGLE source of truth for every answer (checked against the official pages, see KNOWLEDGE-REVIEW.md)
backend/tests/                         127 offline tests (+ tools/local-integration.mjs for wrangler dev)
```
**Nothing has been deployed, no live service was touched, no secret exists in these files.**

Read in this order: `CHANGES.md` (v0.2 first) -> `KNOWLEDGE-REVIEW.md` -> `FIRESTORE-MAPPING.md` -> `ABUSE-PROTECTION.md` -> `ARCHITECTURE-REVIEW.md` -> `MANUAL-STEPS.md` (what only you can do) -> `SETUP.md` -> `CLOUDFLARE-DEPLOY.md` -> `SECURITY.md` -> `TEST-REPORT.md` -> `KNOWN-LIMITATIONS.md`.

Modes the API reports in `mode`: `ai` (model answer, validated), `faq` (written answer; AI off/failed/rejected), `faq_quota` (free allocation used up), `policy` (fixed refusal: off-topic, injection, private data, secrets).
