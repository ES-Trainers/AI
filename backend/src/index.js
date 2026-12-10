import { handleHealth } from "./health.js";
import { handleChat } from "./chat.js";
import { json, errorBody, corsHeaders, originAllowed } from "./http.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return handleHealth(request, env);   // unchanged behavior, see health.js
    if (url.pathname === "/api/chat") {
      if (request.method === "OPTIONS") {
        if (!originAllowed(request, env) || !request.headers.get("Origin")) return new Response(null, { status: 403 });
        return new Response(null, { status: 204, headers: corsHeaders(request, env) });
      }
      if (request.method !== "POST") return json(errorBody("method_not_allowed"), 405, request, env, { Allow: "POST, OPTIONS" });
      if (!originAllowed(request, env)) return json(errorBody("origin_not_allowed"), 403, request, env);
      try { return await handleChat(request, env, globalThis.fetch.bind(globalThis)); }
      catch { return json(errorBody("internal_error"), 500, request, env); }   // no stack traces or internals in responses
    }
    return new Response("Not found", { status: 404 });   // root and everything else: 404, as before
  },
};
