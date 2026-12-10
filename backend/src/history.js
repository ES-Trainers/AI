import { LIMITS } from "./config.js";
import { verifySig } from "./sign.js";
const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;
export const cleanText = s => s.replace(CTRL, "").replace(/\r\n?/g, "\n");

/* Returns {history:[{role,content}]} or {error:code}. Assistant turns must carry a valid server signature. */
export async function parseAndVerify(body, secret) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "invalid_request" };
  const msgs = body.messages;
  if (!Array.isArray(msgs) || msgs.length < 1) return { error: "invalid_request" };
  if (msgs.length > LIMITS.MAX_MESSAGES) return { error: "payload_too_large" };
  for (const m of msgs) {
    if (!m || typeof m !== "object" || Array.isArray(m)) return { error: "invalid_request" };
    if (Object.keys(m).some(k => !["role", "content", "sig"].includes(k))) return { error: "invalid_request" };
    if (m.role !== "user" && m.role !== "assistant") return { error: "invalid_request" };   // no system/tool roles from the browser
    if (typeof m.content !== "string") return { error: "invalid_request" };
    if (m.role === "user") {
      if ("sig" in m) return { error: "invalid_request" };
      if (m.content.length > LIMITS.MAX_USER_CHARS) return { error: "message_too_long" };
      if (!cleanText(m.content).trim()) return { error: "invalid_request" };
    } else if (m.content.length > LIMITS.MAX_ASSISTANT_CHARS) return { error: "payload_too_large" };
  }
  if (msgs[msgs.length - 1].role !== "user") return { error: "invalid_request" };
  let start = 0; while (start < msgs.length && msgs[start].role === "assistant") start++;   // orphan leading assistant turns (window cut) are discarded, never trusted
  const history = [];
  for (let i = start; i < msgs.length; i++) {
    const m = msgs[i];
    if (m.role === "assistant") {
      const prev = msgs[i - 1];
      if (!prev || prev.role !== "user" || !(await verifySig(secret, prev.content, m.content, m.sig))) return { error: "history_tampered" };
      history.push({ role: "assistant", content: m.content });
    } else history.push({ role: "user", content: cleanText(m.content).trim() });
  }
  return { history };
}
