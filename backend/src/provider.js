import { DEFAULT_MODEL, LIMITS } from "./config.js";

export class ProviderError extends Error { constructor(kind, detail) { super(kind); this.kind = kind; this.detail = detail; } }
export const stripThinking = s => s.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<\|?[a-z_]+\|?>/gi, "").trim();
export function extractText(out) {
  if (typeof out === "string") return stripThinking(out);
  const c = out?.choices?.[0];
  const t = out?.response ?? out?.result?.response ?? c?.message?.content ?? c?.text;
  if (typeof t !== "string") throw new ProviderError("bad_output");
  return stripThinking(t);
}
function classify(e) {
  const m = String((e && (e.message || e)) || "");
  if (e instanceof ProviderError) return e;
  if (/timeout/i.test(m)) return new ProviderError("timeout");
  if (/neurons?|daily\s*(free\s*)?(allocation|limit)|quota|4006|429|rate\s*limit|capacity|3040/i.test(m)) return new ProviderError("quota", m.slice(0, 80));
  if (/5035|403|upgrade|paid plan/i.test(m)) return new ProviderError("plan", m.slice(0, 80));
  return new ProviderError("error", m.slice(0, 80));
}
const tmo = env => Number(env.AI_TIMEOUT_MS) > 0 ? Number(env.AI_TIMEOUT_MS) : LIMITS.AI_TIMEOUT_MS;
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new ProviderError("timeout")), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });

/* Provider contract: { name, generate({system, messages, maxTokens}) -> Promise<string> }. Swap by env.AI_PROVIDER. */
export function workersAiProvider(env) {
  if (!env.AI || typeof env.AI.run !== "function") return null;
  const model = env.AI_MODEL || DEFAULT_MODEL;
  return { name: "workers-ai", model, async generate({ system, messages, maxTokens = LIMITS.AI_MAX_TOKENS }) {
    try {
      const out = await withTimeout(env.AI.run(model, { messages: [{ role: "system", content: system }, ...messages], max_completion_tokens: maxTokens, temperature: 0.2 }), tmo(env));
      return extractText(out);
    } catch (e) { throw classify(e); }
  } };
}
/* Future upgrade path. Implemented and unit-tested against a mocked fetch only; no key is configured and it is not used by default. */
export function openAiProvider(env, fetchImpl = fetch) {
  if (!env.OPENAI_API_KEY) return null;
  const model = env.OPENAI_MODEL || "gpt-4o-mini";
  return { name: "openai", model, async generate({ system, messages, maxTokens = LIMITS.AI_MAX_TOKENS }) {
    try {
      const c = new AbortController(); const t = setTimeout(() => c.abort(), LIMITS.AI_TIMEOUT_MS);
      const res = await fetchImpl("https://api.openai.com/v1/chat/completions", { method: "POST", signal: c.signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.OPENAI_API_KEY },
        body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...messages], max_tokens: maxTokens, temperature: 0.2 }) });
      clearTimeout(t);
      if (res.status === 429) throw new ProviderError("quota");
      if (!res.ok) throw new ProviderError("error", "http_" + res.status);
      return extractText(await res.json());
    } catch (e) { throw e instanceof ProviderError ? e : classify(e.name === "AbortError" ? new Error("timeout") : e); }
  } };
}
export function makeProvider(env, fetchImpl) {
  const which = env.AI_PROVIDER || "workers-ai";
  if (env.AI_ENABLED === "false" || which === "none") return null;
  if (which === "openai") return openAiProvider(env, fetchImpl);
  return workersAiProvider(env);
}
