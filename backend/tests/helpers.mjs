import worker from "../src/index.js";
import { _reset } from "../src/ratelimit.js";
import { _resetCache } from "../src/tournaments.js";
import { _resetCache as _resetAiCache } from "../src/chat.js";
export const SECRET = "unit-test-signing-secret-0123456789abcdef";
export const ORIGIN = "https://estrainers.in";
export function mockAI(fn) { const calls = []; return { calls, run: async (model, input) => { calls.push({ model, input }); return fn ? fn(input, model, calls.length) : { response: "ok" }; } }; }
export function mkEnv(over = {}) { return { SIGNING_SECRET: SECRET, ALLOWED_ORIGINS: ORIGIN, LOG_EVENTS: "false", AI_ROUTING: "ai-first", AI: mockAI(), ...over }; }
export function reset() { _reset(); _resetCache(); _resetAiCache(); }
export async function post(env, messages, { origin = ORIGIN, ip = "10.0.0.1", raw, ct = "application/json", headers = {} } = {}) {
  const h = { "Content-Type": ct, "CF-Connecting-IP": ip, ...headers }; if (origin) h.Origin = origin;
  const res = await worker.fetch(new Request("https://worker.example/api/chat", { method: "POST", headers: h, body: raw ?? JSON.stringify({ messages }) }), env, {});
  const text = await res.text(); let body; try { body = JSON.parse(text); } catch { body = null; }
  return { status: res.status, body, text, headers: res.headers };
}
export const call = (env, path, method = "GET", extra = {}) => worker.fetch(new Request("https://worker.example" + path, { method, ...extra }), env, {});
export const user = c => ({ role: "user", content: c });
export const bot = (r, c) => ({ role: "assistant", content: r.body.reply, sig: r.body.sig });
/* Synthetic Firestore REST payload (no real data) */
export const fsDoc = (id, f) => ({ name: `projects/bgmi-firebase/databases/(default)/documents/tournaments/${id}`, fields: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(v) } : { stringValue: v }])) });
export function mockFetch(docs, { status = 200, log = [] } = {}) {
  return async (url, init = {}) => { log.push({ url: String(url), method: init.method || "GET", body: init.body }); return new Response(JSON.stringify({ documents: docs }), { status, headers: { "Content-Type": "application/json" } }); };
}
