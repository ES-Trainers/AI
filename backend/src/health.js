/* PLACEHOLDER. The existing es-trainers-backend /health handler was not supplied, so its exact response is unknown.
   Before deploying, replace this function body with the CURRENT production /health code so the response stays identical
   (see CLOUDFLARE-DEPLOY.md, step 2). */
export function handleHealth() {
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } });
}
