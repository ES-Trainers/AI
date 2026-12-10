import { allowedOrigins } from "./config.js";

export function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const h = { "Vary": "Origin" };
  if (origin && allowedOrigins(env).has(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}
export const originAllowed = (request, env) => {
  const o = request.headers.get("Origin");
  return !o || allowedOrigins(env).has(o);   // no Origin = non-browser client; Origin is NOT authentication
};
export function json(body, status, request, env, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...corsHeaders(request, env), ...extra },
  });
}
export const errorBody = (code, retryAfterSec) => ({ ok: false, error: retryAfterSec ? { code, retryAfterSec } : { code } });
