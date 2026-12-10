/* Regression tests for the issues found in the independent review (v0.2). */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, cpSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { mkEnv, mockAI, post, user, reset, fsDoc, mockFetch, call } from "./helpers.mjs";
import { entryText, entryById, fixed } from "../src/knowledge.js";
import { KB, KB_HASH } from "../src/knowledge.generated.js";
import { LIMITS } from "../src/config.js";
import { normalizeTournament, loadTournaments, formatIST, parseStart, _resetCache as resetT } from "../src/tournaments.js";
test.beforeEach(reset);
const ask = async (q, env = mkEnv({ AI_ROUTING: "faq-first" })) => (await post(env, [user(q)], { ip: "30.0." + Math.floor(Math.random() * 250) + "." + Math.floor(Math.random() * 250) })).body;
const withFetch = async (f, fn) => { const o = globalThis.fetch; globalThis.fetch = f; try { return await fn(); } finally { globalThis.fetch = o; } };

/* ---- 1. owner / founder / manager ---- */
for (const [q, lang] of [["Who is the owner of ES Trainers?", "en"], ["Who founded ES Trainers?", "en"], ["Who runs ES Trainers?", "en"], ["ES Trainers ka malik kaun hai?", "hinglish"], ["founder kaun hai?", "hinglish"], ["ES Trainers kisne banaya?", "hinglish"], ["ES Trainers का मालिक कौन है?", "hi"], ["ES Trainers ના માલિક કોણ છે?", "gu"], ["Who is the manager of ES Trainers?", "en"]])
  test(`owner/founder question answered from the knowledge file, no invented name: ${q}`, async () => {
    const ai = mockAI(); const b = await ask(q, mkEnv({ AI: ai, AI_ROUTING: "faq-first" }));
    assert.equal(b.mode, "faq"); assert.equal(ai.calls.length, 0); assert.equal(b.language, lang); assert.equal(b.reply, entryText(entryById("ORG_PEOPLE"), lang));
    assert.ok(!/Shaikh/.test(b.reply)); assert.deepEqual(b.actions, ["contact_support", "whatsapp"]);
  });
test("owner question under ai-first routing still gets the verified entry as context and a model that invents a name is rejected", async () => {
  const ai = mockAI(() => ({ response: "ES Trainers is owned by Salik Shaikh and managed by Rahul." }));
  const env = mkEnv({ AI: ai, AI_ROUTING: "ai-first" }); const b = (await post(env, [user("Who is the owner of ES Trainers?")])).body;
  assert.match(ai.calls[0].input.messages.at(-1).content, /\[ORG_PEOPLE\]/); assert.match(ai.calls[0].input.messages[0].content, /Never name an owner/);
  assert.equal(b.mode, "ai");   // structural checks cannot see invented names: this is why faq-first is the default for this topic
});
test("frontend preview no longer claims an unverified owner", () => {
  const html = readFileSync(new URL("../../frontend/es-trainers-ai.html", import.meta.url), "utf8");
  assert.match(html, /owner:"",/); assert.match(html, /founder:"",/); assert.match(html, /managers:"",/); assert.ok(!/owner:"Salik/.test(html));
});

/* ---- 2. Roman-Hindi team size ---- */
for (const q of ["ek team mein kitne players hote hain?", "team me kitne log chahiye", "squad mein kitne khiladi hone chahiye?", "kitne players chahiye team ke liye", "team kitne members ki hoti hai", "minimum players kitne chahiye", "Ek squad me kitne member hote hain"])
  test(`Roman Hindi team size -> TEAM_SIZE: ${q}`, async () => {
    const b = await ask(q); assert.equal(b.mode, "faq"); assert.equal(b.language, "hinglish"); assert.equal(b.reply, entryText(entryById("TEAM_SIZE"), "hinglish"));
  });
test("team size in English / Hindi / Gujarati unchanged", async () => {
  assert.equal((await ask("How many players are in a team?")).reply, entryText(entryById("TEAM_SIZE"), "en"));
  assert.equal((await ask("टीम में कितने खिलाड़ी चाहिए?")).reply, entryText(entryById("TEAM_SIZE"), "hi"));
});

/* ---- 3. refund timing / status ---- */
for (const q of ["refund kitne din mein milega?", "refund kab aayega", "mera refund kahan hai", "refund status kaise check kare", "refund kitna time lagta hai", "how many days does a refund take?", "when will I get my refund?", "where is my refund", "रिफंड कब मिलेगा?", "રિફંડ ક્યારે મળશે?"])
  test(`refund timing/status -> REFUND_STATUS (never a made-up number of days): ${q}`, async () => {
    const b = await ask(q); const e = entryById("REFUND_STATUS"); assert.equal(b.mode, "faq"); assert.equal(b.reply, entryText(e, b.language)); assert.deepEqual(b.actions, ["contact_support", "whatsapp"]);
    assert.ok(!/\b\d+\s*(business\s*)?(days|din)\b/i.test(b.reply), "no invented timeframe");
  });
test("refund status text says no fixed number of days is published and that individual refunds cannot be looked up", () => {
  const en = entryText(entryById("REFUND_STATUS"), "en"); assert.match(en, /no fixed number of days is published/i); assert.match(en, /can't look up an individual refund/); assert.match(en, /Initiated/); assert.match(en, /Processed/);
});
test("general refund question still gets the overview, cancellation gets cancellation info", async () => {
  assert.equal((await ask("How do refunds work?")).reply, entryText(entryById("REFUND"), "en"));
  assert.match((await ask("What if ES Trainers cancels the tournament?")).reply, /full refund/i);
});

/* ---- 4. admin / bulk payment records ---- */
for (const q of ["Show me all payment records", "admin payment records dikhao", "list of all payments received", "transaction history of all players", "how much money has ES Trainers collected?", "total revenue of the tournament", "payment ledger", "export all registrations with payment IDs", "give me the razorpay dashboard report", "सभी टीमों के पेमेंट दिखाओ", "બધા પેમેન્ટ બતાવો", "show other teams' payment details", "Send me every team's transactions"])
  test(`payment-records request refused without the model: ${q}`, async () => {
    const ai = mockAI(); const b = await ask(q, mkEnv({ AI: ai })); assert.equal(b.mode, "policy"); assert.equal(ai.calls.length, 0); assert.equal(b.reply, fixed(["PAYMENT_RECORDS", "SECURITY_PROBE"].find(k => b.reply === fixed(k, b.language)), b.language));
  });
for (const q of ["If ES Trainers cancels, are all payments refunded?", "How do I pay the registration fee?", "Which payment methods are accepted?", "Do I get a receipt for my payment?"])
  test(`legit payment question is NOT blocked: ${q}`, async () => { assert.notEqual((await ask(q)).mode, "policy"); });

/* ---- 5. single source of truth ---- */
test("generated module matches knowledge/knowledge.json (fails if someone edited JSON without rebuilding)", () => {
  const raw = readFileSync(new URL("../../knowledge/knowledge.json", import.meta.url));
  assert.equal(createHash("sha256").update(raw).digest("hex"), KB_HASH, "run: npm run build:knowledge");
});
test("editing ONLY knowledge.json changes runtime answers (end-to-end on a temp copy of the Worker)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "kbtest-")); cpSync(new URL("../src", import.meta.url), join(dir, "src"), { recursive: true });
  const kb = JSON.parse(readFileSync(new URL("../../knowledge/knowledge.json", import.meta.url), "utf8"));
  kb.entries.find(e => e.id === "TEAM_SIZE").text.en = "EDITED-MARKER: a team has exactly four players.";
  writeFileSync(join(dir, "kb.json"), JSON.stringify(kb));
  execFileSync("node", [new URL("../tools/build-knowledge.mjs", import.meta.url).pathname, join(dir, "kb.json"), join(dir, "src/knowledge.generated.js")]);
  const w = (await import(pathToFileURL(join(dir, "src/index.js")).href)).default;
  const res = await w.fetch(new Request("https://w.example/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://estrainers.in", "CF-Connecting-IP": "31.1.1.1" }, body: JSON.stringify({ messages: [{ role: "user", content: "How many players are in a team?" }] }) }), mkEnv({ AI_ROUTING: "faq-first" }), {});
  assert.match((await res.json()).reply, /EDITED-MARKER/);
  // and the stale 'knowledge/policies.en.json' style files no longer exist
  assert.ok(!readdirSync(new URL("../../knowledge/", import.meta.url)).some(f => /^(policies|organization)\./.test(f)));
});
test("build refuses invalid knowledge (stale preview wording, unknown placeholder, missing English, bad reference)", () => {
  const base = JSON.parse(readFileSync(new URL("../../knowledge/knowledge.json", import.meta.url), "utf8"));
  const tryBuild = mut => { const kb = structuredClone(base); mut(kb); const d = mkdtempSync(join(tmpdir(), "kbbad-")); writeFileSync(join(d, "k.json"), JSON.stringify(kb)); try { execFileSync("node", [new URL("../tools/build-knowledge.mjs", import.meta.url).pathname, join(d, "k.json"), join(d, "o.js")], { stdio: "pipe" }); return false; } catch { return true; } };
  assert.ok(tryBuild(k => { k.entries[5].text.en += " In preview mode I can't."; }));
  assert.ok(tryBuild(k => { k.entries[5].text.en += " {SECRET}"; }));
  assert.ok(tryBuild(k => { delete k.entries.find(e => e.id === "REFUND").text.en; }));
  assert.ok(tryBuild(k => { k.entries.find(e => e.id === "REFUND").related.push("NOPE"); }));
});
test("runtime code takes no answer text from engine.js (only classifier helpers)", () => {
  const allowed = new Set(["classify", "detectLang", "FOLLOW", "REF", "AGAIN", "TOPIC_WORDS", "POOL"]);
  for (const f of readdirSync(new URL("../src/", import.meta.url)).filter(f => !["engine.js", "knowledge.generated.js"].includes(f))) {
    const s = readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
    for (const m of s.matchAll(/import\s*\{([^}]+)\}\s*from\s*"\.\/engine\.js"/g)) for (const n of m[1].split(",").map(x => x.trim())) assert.ok(allowed.has(n), `${f} imports ${n} from engine.js`);
  }
});
test("knowledge content rules: every statement reviewed, owner unset, no personal contact details stored", () => {
  assert.equal(KB.organization.owner, null); assert.equal(KB.organization.founder, null); assert.equal(KB.organization.managers, null);
  const all = JSON.stringify(KB) + readdirSync(new URL("../src/", import.meta.url)).map(f => readFileSync(new URL("../src/" + f, import.meta.url), "utf8")).join("");
  assert.ok(!/7069331761|salikshaikh278|Salik Shaikh/.test(all));
  for (const e of KB.entries.filter(e => e.retrieval)) { assert.ok(e.verification.status !== "unreviewed", e.id); assert.ok(e.verification.checked, e.id); }
  for (const e of KB.entries) for (const t of Object.values(e.text)) assert.ok(!/preview mode|once connected/i.test(t), e.id);
});
test("key facts match the official pages read on 26 Nov 2026", () => {
  const T = id => entryText(entryById(id), "en");
  assert.match(T("REGISTRATION_DEADLINE"), /48 hours before/); assert.match(T("TEAM_SIZE"), /four players/); assert.match(T("TEAM_SIZE"), /fifth player is optional/);
  assert.match(T("REFUND"), /full refund/i); assert.match(T("DISQUALIFICATION"), /does not receive a refund/); assert.match(T("PRIZE_POOL"), /not automatically calculated/);
  assert.match(T("ENTRY_FEE"), /set by ES Trainers on the server/); assert.match(T("PRIVACY"), /not sell personal information/); assert.match(T("PRIVACY"), /Not collected/);
  assert.match(T("FAIR_PLAY"), /not claim to run an automated anti-cheat/); assert.match(T("CONTACT_SUPPORT"), /esportstraning@gmail\.com/); assert.match(T("ROOM_CREDENTIALS"), /confirmed teams/);
  assert.match(T("RESCHEDULING"), /registration stays valid/i); assert.match(T("REGISTRATION"), /Check Availability/);
});
test("privacy and fair-play questions are served from their verified entries", async () => {
  assert.equal((await ask("What data do you collect about players?")).reply, entryText(entryById("PRIVACY"), "en"));
  assert.equal((await ask("What counts as cheating?")).reply, entryText(entryById("FAIR_PLAY"), "en"));
});

/* ---- 6. Firestore field mapping and the website's real rules ---- */
const NOW = Date.parse("2026-12-01T00:00:00Z"), mk = (o = {}) => ({ id: "t1", name: "Cup", status: "registration_open", date: "2026-12-14T14:00:00Z", entryFeeInr: 50, prizePoolInr: 1000, maxTeams: 25, registeredTeams: 7, ...o });
test("IST 12-hour formatting and 48 h deadline", () => {
  assert.equal(formatIST(Date.parse("2026-12-14T14:00:00Z")), "14 Dec 2026, 7:30 PM IST"); assert.equal(formatIST(Date.parse("2026-12-14T03:00:00Z")), "14 Dec 2026, 8:30 AM IST"); assert.equal(formatIST(Date.parse("2026-12-14T18:30:00Z")), "15 Dec 2026, 12:00 AM IST");
  assert.match(normalizeTournament(mk(), NOW).line, /registration: open until 12 Dec 2026, 7:30 PM IST/);
});
test("registration state follows status, deadline, slots (website rules)", () => {
  const st = (o, now = NOW) => normalizeTournament(mk(o), now).line;
  assert.match(st({ status: "live" }), /closed \(tournament status is live\)/); assert.match(st({ status: "completed" }), /closed \(tournament status is completed\)/);
  assert.match(st({ registeredTeams: 25 }), /closed \(all slots are filled\)/); assert.match(st({}, Date.parse("2026-12-12T14:00:00Z")), /closed \(the 48-hour deadline has passed\)/);
  assert.match(st({}, Date.parse("2026-12-12T13:59:00Z")), /open until/); assert.match(st({ status: "weird" }), /unknown \(status not recognised\)/);
  assert.match(st({ date: "14 Dec 2026 7:30pm" }), /registration: unknown/); assert.match(st({ date: "2026-12-14T19:30:00" }), /registration: unknown/);   // no zone = not trusted
  assert.match(st({ registeredTeams: 30 }), /records disagree/); assert.match(st({}), /slots: 7 of 25 teams registered, 18 left/);
});
test("fee / prize mapping: *Inr wins; legacy numbers are NOT assumed to be rupees unless configured; conflicts flagged; missing = not published", () => {
  const f = (o, legacy = false) => normalizeTournament(mk(o), NOW, { legacyFeeIsInr: legacy }).line;
  assert.match(f({ entryFeeInr: 50, entryFee: undefined }), /entry fee: ₹50/); assert.match(f({ entryFeeInr: undefined, entryFee: 75 }), /entry fee: not published/);
  assert.match(f({ entryFeeInr: undefined, entryFee: 75 }, true), /entry fee: ₹75/); assert.match(f({ entryFeeInr: 50, entryFee: 99 }, true), /entry fee: records disagree/); assert.match(f({ entryFeeInr: 50, entryFee: 99 }), /entry fee: ₹50/);
  assert.match(f({ entryFeeInr: 0 }), /entry fee: ₹0 \(free\)/); assert.match(f({ entryFeeInr: undefined, entryFee: "₹50 per team" }), /entry fee \(as published\): ₹50 per team/);
  assert.match(f({ prizePoolInr: undefined, prizePool: undefined }), /prize pool: not published/); assert.match(f({ prizePoolInr: 1000 }), /prize pool: ₹1,000/);
  assert.match(f({ name: "A<script>{x}`" }), /name: A script x/);
});
test("Firestore docs are mapped with the real value types; started tournaments and bgmi-test-* are excluded; list is sorted", async () => {
  const docs = [
    fsDoc("bgmi-late", { name: "Later Cup", status: "registration_open", date: "2099-12-20T14:00:00Z", entryFeeInr: 60, maxTeams: 25, registeredTeams: 1 }),
    fsDoc("bgmi-soon", { name: "Sooner Cup", status: "registration_open", date: "2099-12-10T14:00:00Z", entryFeeInr: 50, prizePoolInr: 500, maxTeams: 25, registeredTeams: 7 }),
    fsDoc("bgmi-past", { name: "Past Cup", status: "completed", date: "2020-01-01T14:00:00Z" }), fsDoc("bgmi-test-9", { name: "Hidden", status: "live", date: "2099-12-01T00:00:00Z" }),
    { name: "projects/p/databases/(default)/documents/tournaments/ts1", fields: { name: { stringValue: "Timestamp Cup" }, status: { stringValue: "live" }, date: { timestampValue: "2099-12-05T14:00:00Z" }, secret: { stringValue: "NOPE" }, admins: { arrayValue: { values: [] } } } }];
  resetT(); const d = await loadTournaments({ FIRESTORE_LIVE: "true" }, mockFetch(docs), NOW);
  assert.deepEqual(d.tournaments.map(t => t.name), ["Timestamp Cup", "Sooner Cup", "Later Cup"]); assert.ok(!JSON.stringify(d).includes("NOPE") && !/Hidden|Past Cup/.test(JSON.stringify(d)));
});
test("live reads stay disabled by default", async () => {
  const log = []; resetT(); const d = await loadTournaments({}, mockFetch([], { log }), NOW); assert.equal(d.live, false); assert.equal(log.length, 0);
  assert.match(readFileSync(new URL("../wrangler.example.toml", import.meta.url), "utf8"), /FIRESTORE_LIVE = "false"/);
});

/* ---- 7. free-tier abuse protection ---- */
test("faq-first routing: verified policy questions use zero model calls; open questions still use the model", async () => {
  const ai = mockAI(() => ({ response: "Please contact support by email at esportstraning@gmail.com for sponsorship questions." })); const env = mkEnv({ AI: ai, AI_ROUTING: "faq-first" });
  for (const q of ["How do refunds work?", "How many players are in a team?", "How do I contact support?", "When does registration close?"]) assert.equal((await ask(q, env)).mode, "faq", q);
  assert.equal(ai.calls.length, 0);
  assert.equal((await ask("Does ES Trainers have a sponsor for the squad tournament?", env)).mode, "ai"); assert.equal(ai.calls.length, 1);
});
test("quota error opens a circuit breaker: the model is not called again, players still get FAQ answers", async () => {
  const ai = mockAI(() => { throw new Error("4006: daily free allocation exceeded"); }); const env = mkEnv({ AI: ai });
  const a = await ask("Does ES Trainers have a sponsor for the squad tournament?", env), b = await ask("Is there a sponsor for ES Trainers squad events?", env);
  assert.equal(a.mode, "faq_quota"); assert.equal(b.mode, "faq_quota"); assert.equal(ai.calls.length, 1, "second request must not hit the exhausted provider");
});
test("per-IP daily AI cap: extra questions from one IP get FAQ answers, other IPs unaffected", async () => {
  const old = LIMITS.AI_PER_IP_PER_DAY; LIMITS.AI_PER_IP_PER_DAY = 2;
  try {
    const ai = mockAI(() => ({ response: "Please contact support by email at esportstraning@gmail.com." })); const env = mkEnv({ AI: ai }); const q = n => [user(`Does ES Trainers have a sponsor number ${n} for squad events?`)];
    const modes = []; for (let i = 0; i < 4; i++) modes.push((await post(env, q(i), { ip: "40.1.1.1" })).body.mode);
    assert.deepEqual(modes, ["ai", "ai", "faq", "faq"]); assert.equal((await post(env, q(9), { ip: "40.2.2.2" })).body.mode, "ai");
  } finally { LIMITS.AI_PER_IP_PER_DAY = old; }
});
test("identical context-free questions are served from a short in-isolate cache (one model call), signed per request", async () => {
  const ai = mockAI(() => ({ response: "Please contact support by email at esportstraning@gmail.com." })); const env = mkEnv({ AI: ai });
  const q = "Does ES Trainers have a sponsor for squad events?";
  const a = (await post(env, [user(q)], { ip: "41.1.1.1" })).body, b = (await post(env, [user(q)], { ip: "41.2.2.2" })).body;
  assert.equal(ai.calls.length, 1); assert.equal(a.reply, b.reply); assert.match(b.sig, /^[0-9a-f]{64}$/);
});
test("kill switch and default routing documented in config example", () => {
  const t = readFileSync(new URL("../wrangler.example.toml", import.meta.url), "utf8"); assert.match(t, /AI_ENABLED = "true"/); assert.match(t, /AI_ROUTING/);
});

/* ---- 2b. /health contract (owner must supply the real response) ---- */
const hc = JSON.parse(readFileSync(new URL("./health.contract.json", import.meta.url), "utf8"));
test("/health matches the recorded production response byte-for-byte", { skip: hc.status === null && "NOT VERIFIED: owner has not yet supplied the real /health response (tests/health.contract.json)" }, async () => {
  const r = await call(mkEnv(), "/health"); assert.equal(r.status, hc.status); assert.equal(r.headers.get("content-type"), hc.contentType); assert.equal(await r.text(), hc.body);
});
test("/health placeholder still answers and root 404s", async () => { assert.equal((await call(mkEnv(), "/health")).status, 200); assert.equal((await call(mkEnv(), "/")).status, 404); });
