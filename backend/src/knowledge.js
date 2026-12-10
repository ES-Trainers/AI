import { KB } from "./knowledge.generated.js";
/* Runtime view of knowledge/knowledge.json (compiled into knowledge.generated.js). No answer text lives anywhere else. */
export const org = KB.organization;
const VARS = { EMAIL: org.email, WA: org.whatsapp, SITE: org.website, IG: org.instagram, IGH: org.instagramHandle };
export const sub = s => s.replace(/\{(\w+)\}/g, (m, k) => VARS[k] ?? m);
const BY_ID = new Map(KB.entries.map(e => [e.id, e]));
const BY_INTENT = new Map(); for (const e of KB.entries) for (const i of e.intents) if (!BY_INTENT.has(i)) BY_INTENT.set(i, e);
export const entryById = id => BY_ID.get(id) || null;
export const entryForIntent = intent => BY_INTENT.get(intent) || null;
export const FIXED_KEYS = Object.keys(KB.fixed);
export const fixed = (k, lang) => sub((KB.fixed[k][lang] || KB.fixed[k].en));

/* Text of an entry in the player's language; falls back to English plus an honest note. */
export function entryText(entry, lang) {
  if (entry.text[lang]) return sub(entry.text[lang]);
  const note = lang !== "en" && KB.fixed.NOTE_ENGLISH[lang] ? KB.fixed.NOTE_ENGLISH[lang] + "\n\n" : "";
  return note + sub(entry.text.en);
}
const STOP = new Set("the a an is are to of for and or in on at my i you do does how what when where which can me it this that with be if".split(" "));
const words = s => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOP.has(w));

export function retrieve({ intent, text, maxChars = 2600 }) {
  const base = entryForIntent(intent); let list = [];
  if (base && base.retrieval) list = [base, ...base.related.map(entryById).filter(Boolean)];
  else if (!base) {
    const q = new Set(words(text));
    list = KB.entries.filter(e => e.retrieval).map(e => [e, words(e.text.en).filter(w => q.has(w)).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => e);
  }
  const parts = []; let used = 0; const sections = [];
  for (const e of list) { const t = sub(e.text.en); if (used + t.length <= maxChars) { parts.push(`[${e.id}]\n${t}`); used += t.length; sections.push(e.id); } }
  return { sections, text: parts.join("\n\n"), org: `[ORGANIZATION]\nOfficial support email: ${org.email}. WhatsApp community: ${org.whatsapp}. Website: ${org.website}. Instagram: ${org.instagram}. Official pages: ${["terms", "refund-policy", "rules", "fair-play", "privacy", "contact", "about", "bgmi"].map(p => org.website + p + ".html").join(", ")}.` };
}
