# knowledge/

`knowledge.json` is the **single source of truth** for everything the assistant may state: organization facts, every policy answer (English plus Hinglish/Hindi/Gujarati where available), fixed refusal texts, which entries are served without the model (`faqFirst`), which depend on live data (`liveOnly`/`liveNote`) and, for each entry, which official pages it was checked against (`verification`).

Workflow: edit `knowledge.json` -> `cd backend && npm run build:knowledge` (also runs automatically before `npm test`) -> the build validates the file and regenerates `backend/src/knowledge.generated.js`, the only place the Worker reads answer text from. A test fails if the generated file is out of date, and another test proves that changing only the JSON changes the Worker's reply.
`backend/src/engine.js` is a generated copy of the old frontend classifier; its answer texts are dead data and are never used.
Review status of each entry: see `KNOWLEDGE-REVIEW.md`.
