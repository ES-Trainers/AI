/* Real server-side signing (HMAC-SHA256 via Web Crypto). A reply's signature binds the reply text to the
   user message it answered, so a client cannot invent assistant turns or move a real reply under another
   question. It does NOT stop replay of a genuine (question, reply) pair: that is harmless (both were real). */
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function key(secret) { return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); }
const material = (user, reply) => `es-ai-sig-v1\n${user.length}:${user}\n${reply.length}:${reply}`;
export const secretOk = s => typeof s === "string" && s.length >= 32;
export async function signReply(secret, userText, reply) {
  if (!secretOk(secret)) throw new Error("signing_secret_missing");
  return hex(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(material(userText, reply))));
}
export async function verifySig(secret, userText, reply, sig) {
  if (typeof sig !== "string" || !/^[0-9a-f]{64}$/.test(sig) || !secretOk(secret)) return false;
  const expect = await signReply(secret, userText, reply);
  let d = 0; for (let i = 0; i < 64; i++) d |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  return d === 0;
}
