import test from "node:test";
import assert from "node:assert/strict";
import { mkEnv, mockAI, post, user, reset } from "./helpers.mjs";
import { openAiProvider, extractText, stripThinking } from "../src/provider.js";
test.beforeEach(reset);

/* 13: provider failures and quota exhaustion degrade to the FAQ, never to a fake AI answer */
test("free quota exhausted -> FAQ answer, mode faq_quota, no raw provider error exposed", async () => {
  const env = mkEnv({ AI: mockAI(() => { throw new Error("4006: you have used up your daily free allocation of 10,000 neurons"); }) });
  const r = await post(env, [user("How do refunds work?")]); assert.equal(r.status, 200); assert.equal(r.body.mode, "faq_quota"); assert.match(r.body.reply, /refund/i); assert.ok(!/neurons|4006/i.test(r.text));
});
test("model timeout -> FAQ", async () => {
  const env = mkEnv({ AI_TIMEOUT_MS: "40", AI: { run: () => new Promise(() => {}) } });
  const r = await post(env, [user("How do refunds work?")]); assert.equal(r.status, 200); assert.equal(r.body.mode, "faq");
});
test("generic provider error, empty output, malformed output -> FAQ", async () => {
  for (const fn of [() => { throw new Error("boom"); }, () => ({ response: "" }), () => ({ weird: true }), () => null]) {
    const r = await post(mkEnv({ AI: mockAI(fn) }), [user("How do refunds work?")]); assert.equal(r.body.mode, "faq"); assert.ok(r.body.reply.length > 20);
  }
});
test("no AI binding / AI disabled -> FAQ, banner-compatible response", async () => {
  for (const env of [mkEnv({ AI: undefined }), mkEnv({ AI_ENABLED: "false" })]) { const r = await post(env, [user("How do I contact support?")]); assert.equal(r.body.mode, "faq"); assert.ok(r.body.actions.includes("contact_support")); }
});
test("FAQ answers never mention 'preview mode' (stale text from the old frontend is filtered)", async () => {
  for (const q of ["Prize pool kitna hai?", "Show me tournament rules", "When does registration close?", "What is the room id?", "Results kab aayenge?"]) {
    const r = await post(mkEnv({ AI_ENABLED: "false" }), [user(q)]); assert.ok(!/preview mode|once connected/i.test(r.body.reply), q + " -> " + r.body.reply);
  }
});
test("model is the configured free-plan Workers AI model; reasoning blocks are stripped", async () => {
  const ai = mockAI(() => ({ choices: [{ message: { content: "<think>hmm</think>Wait about a minute and tap **Retry confirming payment**." } }] }));
  const r = await post(mkEnv({ AI: ai }), [user("Paise kat gaye lekin confirm nahi hua")]); assert.equal(ai.calls[0].model, "@cf/google/gemma-4-26b-a4b-it"); assert.ok(!/think/.test(r.body.reply));
  assert.equal(stripThinking("<think>x</think> hi"), "hi"); assert.equal(extractText({ result: { response: "r" } }), "r");
});
test("OpenAI provider can be swapped in with no logic changes (mocked fetch only)", async () => {
  assert.equal(openAiProvider({}), null);
  const seen = []; const p = openAiProvider({ OPENAI_API_KEY: "test-key-not-real" }, async (url, init) => { seen.push({ url, init }); return new Response(JSON.stringify({ choices: [{ message: { content: "Hello" } }] }), { status: 200 }); });
  assert.equal(await p.generate({ system: "s", messages: [{ role: "user", content: "u" }] }), "Hello"); assert.equal(seen[0].url, "https://api.openai.com/v1/chat/completions"); assert.match(seen[0].init.headers.Authorization, /^Bearer /);
  const q = openAiProvider({ OPENAI_API_KEY: "k" }, async () => new Response("{}", { status: 429 })); await assert.rejects(() => q.generate({ system: "s", messages: [] }), e => e.kind === "quota");
  const orig = globalThis.fetch; globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: "Open the BGMI page and tap **Check Availability** for your team name." } }] }), { status: 200 });
  try { const r = await post(mkEnv({ AI_PROVIDER: "openai", OPENAI_API_KEY: "k", AI: undefined }), [user("How do I register my team?")]); assert.equal(r.body.mode, "ai"); } finally { globalThis.fetch = orig; }
});
