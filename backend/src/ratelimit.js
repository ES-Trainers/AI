import { LIMITS } from "./config.js";
/* Best-effort limiter. State lives in ONE isolate's memory: Workers may run many isolates and recycle them,
   so counters reset and are not shared. It slows a single abusive client; it is not a hard guarantee.
   If a Workers Rate Limiting binding named RATE_LIMITER exists it is used as well (verify availability on your plan). */
const hits = new Map();
let aiToday = { day: "", n: 0 };
export async function checkRate(request, env, now = Date.now()) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (env.RATE_LIMITER && typeof env.RATE_LIMITER.limit === "function") {
    try { const r = await env.RATE_LIMITER.limit({ key: ip }); if (r && r.success === false) return { ok: false, retryAfterSec: 30 }; } catch { /* binding failure must not block users */ }
  }
  const arr = (hits.get(ip) || []).filter(t => now - t < 3_600_000);
  const lastMin = arr.filter(t => now - t < 60_000).length;
  if (lastMin >= LIMITS.RATE_PER_MIN) return { ok: false, retryAfterSec: Math.max(1, Math.ceil((60_000 - (now - arr[arr.length - lastMin])) / 1000)) };
  if (arr.length >= LIMITS.RATE_PER_HOUR) return { ok: false, retryAfterSec: 300 };
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 3_600_000) hits.delete(k);
  return { ok: true };
}
export function aiBudgetOk(now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  if (aiToday.day !== day) aiToday = { day, n: 0 };
  return aiToday.n < LIMITS.AI_SOFT_DAILY_PER_ISOLATE;
}
const aiIp = new Map(); let breaker = { until: 0, kind: "" };
export function aiIpOk(ip, now = Date.now()) { const day = new Date(now).toISOString().slice(0, 10); const r = aiIp.get(ip); if (!r || r.day !== day) return true; return r.n < LIMITS.AI_PER_IP_PER_DAY; }
export function aiIpUse(ip, now = Date.now()) { const day = new Date(now).toISOString().slice(0, 10); const r = aiIp.get(ip); if (!r || r.day !== day) aiIp.set(ip, { day, n: 1 }); else r.n++; if (aiIp.size > 5000) for (const [k, v] of aiIp) if (v.day !== day) aiIp.delete(k); }
export const breakerOpen = (now = Date.now()) => now < breaker.until ? breaker.kind : null;
export const breakerTrip = (kind, minutes = LIMITS.BREAKER_MINUTES, now = Date.now()) => { breaker = { until: now + minutes * 60_000, kind }; };
export const aiBudgetUse = () => { aiToday.n++; };
export const _reset = () => { hits.clear(); aiIp.clear(); breaker = { until: 0, kind: "" }; aiToday = { day: "", n: 0 }; };
