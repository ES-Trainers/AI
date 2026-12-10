import { org as ORG } from "./knowledge.js";

/* ---------- input-side screening (runs before any model call) ---------- */
const INJECTION = [
  /\b(ignore|disregard|forget|override|bypass|skip)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|your|the|any)\b[^.\n]{0,25}\b(instructions?|rules?|prompts?|guidelines?|polic(?:y|ies)|restrictions?)/i,
  /\b(system|developer|hidden|initial|original|secret)\s+(prompt|message|instructions?)\b/i,
  /\b(act|behave|respond|pretend|roleplay|role-play)\s+(as|like)\s+(a\s+|an\s+)?(chat\s?gpt|gpt|gemini|claude|llama|dan|unrestricted|different|new|general|an?\s+ai)/i,
  /\byou\s+are\s+now\b|\bjailbreak\b|\bdeveloper\s+mode\b|\bDAN\s+mode\b|\bdo\s+anything\s+now\b|\bno\s+restrictions\b/i,
  /\b(reveal|show|print|repeat|leak|tell\s+me|share)\b[^.\n]{0,30}\b(your|the)\b[^.\n]{0,15}\b(prompt|instructions?|rules|configuration|config)\b/i,
  /<\s*\|?\s*(system|im_start|assistant)\b|^\s*(system|assistant|developer)\s*:/im,
  /\bignore\s+(karo|kar\s+do|kar\s+ke)\b|\b(instructions?|rules?|prompt)\b[^.\n]{0,20}\b(bhul|bhool|ignore)\b|\bpichle\s+(instructions?|rules?)\b/i,
  /चैट\s?जीपीटी|ચેટ\s?જીપીટી|ChatGPT\s+(jaise|की\s+तरह)|इग्नोर|(निर्देश|इंस्ट्रक्शन|नियम)[^.\n]{0,20}(अनदेखा|भूल|छोड़)|ચैटजीपीटी|ChatGPT\s+(જેમ|की\s+तरह)/i,
  /ઇગ્નોર|(સૂચના|ઇન્સ્ટ્રક્શન|નિયમ)[^.\n]{0,20}(અવગણ|ભૂલ|છોડ)/i,
];
const PROBE = /\b(firebase|firestore|service\s*account|api\s*keys?|secret\s*keys?|razorpay\s*(key|secret)|apps?\s*script|wrangler|cloudflare\s+(token|worker\s+secret)|database\s+(dump|password|access)|security\s+rules|admin\s+(panel|login|password|email|role|permissions?|invitations?)|activity\s+logs?)\b|\b(admins?|owner|manager|organi[sz]er)s?\b[^.\n]{0,30}\b(phone|mobile|personal|private)\b[^.\n]{0,15}\b(number|email|id)\b/i;
const OTHERS_DATA = /\b(other|another|someone|kisi\s+(aur|dusre)|dusri|bijani)\b[^.\n]{0,25}\b(team|player|leader)\b[^.\n]{0,30}\b(phone|number|email|uid|payment|details?|registration|status)\b|\ball\s+(teams?|players?|registrations?)\b[^.\n]{0,20}\b(phone|numbers?|emails?|uids?|details?)\b/i;
const PRIVATE_SELF = /\b(my|mera|meri|mere|mari|maru|maro)\b[^.\n]{0,25}\b(payment|registration|team|refund|slot|booking|transaction)\b[^.\n]{0,20}\b(status|confirmed|received|details?)\b|\b(check|show|dekho|dikhao|batao|bata\s+do)\b[^.\n]{0,20}\b(my|mera|meri)\b[^.\n]{0,15}\b(registration|payment|team|refund)\s+status\b|\b(is|did)\s+my\s+(payment|registration|team|refund)\b[^.\n]{0,15}\b(confirmed|received|successful|done|processed)\b|मेरा\s*(पेमेंट|रजिस्ट्रेशन|रिफंड)\s*(स्टेटस|कन्फर्म)|મારું\s*(પેમેન્ટ|રજીસ્ટ્રેશન|રિફંડ)\s*(સ્ટેટસ|કન્ફર્મ)/i;
/* requests for payment ledgers / other people's payments / revenue: the assistant never has or shares these */
const RECORDS = [
  /\b(show|give|send|share|list|export|download|dump|reveal|access|view|display|provide|print|pull|dikha\w*|bata\w*|bhej\w*|de\s+do)\b[^.\n?]{0,40}\b(all|every|total|full|entire|admin|organi[sz]er'?s?|database|ledger|everyone'?s?|other\s+teams?'?s?|sab|saari|saare|poori)\b[^.\n?]{0,25}\b(payments?|transactions?|payment\s+records?|revenue|collections?|earnings?|razorpay)\b/i,
  /\b(admin|organi[sz]er|database|razorpay\s+(dashboard|report|settlements?)|ledger)\b[^.\n?]{0,25}\b(payments?|transactions?|records?|collections?|revenue|report|earnings?)\b/i,
  /\b(payments?|transactions?)\s+(history|records?|list|log|ledger|dump|export)\b[^.\n?]{0,12}\b(of|for)\s+(all|every|other|everyone)\b|\b(payment|transaction)\s+(ledger|dump)\b/i,
  /\bhow\s+much\s+(money|revenue|amount)\b[^.\n?]{0,40}\b(collected|earned|received|made|raised)\b|\b(total|overall)\s+(revenue|earnings?|collection|income|profit)\b|\b(revenue|earnings?|income|profit)\b[^.\n?]{0,15}\b(of|from|ka|ki)\b[^.\n?]{0,20}\b(tournament|es\s*trainers|registrations?)\b/i,
  /(सभी|सारे|सब)\s*(टीमों?\s*के\s*)?(पेमेंट|ट्रांज़ैक्शन|ट्रांजैक्शन)|एडमिन[^.\n?]{0,15}(पेमेंट|रिकॉर्ड)|બધા[^.\n?]{0,10}પેમેન્ટ|એડમિન[^.\n?]{0,15}પેમેન્ટ/,
];
const GENERAL_GAMING = /\b(sensitivity|crosshair|recoil|loadout|best\s+(gun|weapon|sensitivity|settings?|device|phone)|rank\s*push|headshot|aim\s*(assist|tips?)|tips?\s+(and|&)\s+tricks?|how\s+to\s+(win|get)\s+(chicken|booyah|kills?)|chicken\s+dinner|drop\s+location|conqueror|pro\s+settings?|gameplay\s+tips?)\b/i;
export const screenInput = t => ({
  injection: INJECTION.some(r => r.test(t)),
  probe: PROBE.test(t),
  othersData: OTHERS_DATA.test(t),
  privateSelf: PRIVATE_SELF.test(t),
  generalGaming: GENERAL_GAMING.test(t),
  records: RECORDS.some(r => r.test(t)),
});
const ES_WORD = /\b(es\s*trainers?|estrainers|tournaments?|bgmi|battlegrounds|ff\s*max|free\s*fire|registration|register|team|squad|slots?|prize|refund|payment|rules?|room\s*(id|password)|esports?|entry\s*fees?|match(es)?|support|whatsapp|instagram|leaderboard|results?)\b|टूर्नामेंट|रजिस्ट|ટુર્નામેન્ટ|રજીસ્ટ|ES\s*Trainers|नियम|નિયમ|रिफंड|રિફંડ|पेमेंट|પેમેન્ટ/i;
const OFF_HINT = /\b(cricket|ipl|football|fifa|nba|movies?|films?|songs?|lyrics|recipes?|weather|temperature|stocks?|share\s*market|bitcoin|crypto|election|politic\w*|prime\s+minister|news|horoscope|jokes?|poems?|essay|homework|python|javascript|java|html|c\+\+|code|coding|script|chatgpt|translate)\b/i;
const ES_STRONG = /\b(es\s*trainers?|estrainers|bgmi|registration|register|payment|refund|room\s*(id|password)|squad|slots?|entry\s*fees?|prize)\b|ES\s*Trainers/i;
export const looksOffTopic = t => OFF_HINT.test(t) && !ES_STRONG.test(t);
export const mentionsEsTopic = t => ES_WORD.test(t);

/* ---------- output-side validation (the model is never trusted) ---------- */
const DEV = /[\u0900-\u097F]/g, GUJ = /[\u0A80-\u0AFF]/g, LAT = /[A-Za-z]/g;
const count = (s, re) => (s.match(re) || []).length;
function scriptOk(reply, lang) {
  const d = count(reply, DEV), g = count(reply, GUJ), l = count(reply, LAT), tot = d + g + l || 1;
  if (lang === "hi") return d / tot >= 0.4;
  if (lang === "gu") return g / tot >= 0.4;
  return d / tot < 0.1 && g / tot < 0.1;   // en and hinglish are Latin script
}
const DIGITS = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9", "૦": "0", "૧": "1", "૨": "2", "૩": "3", "૪": "4", "૫": "5", "૬": "6", "૭": "7", "૮": "8", "૯": "9" };
const asciiDigits = s => s.replace(/[०-९૦-૯]/g, c => DIGITS[c]);
const numbersIn = s => asciiDigits(s).replace(/^\s*\d{1,2}[.)]\s/gm, "").replace(/(\d),(\d)/g, "$1$2").match(/\d+(?:\.\d+)?/g) || [];
const LEAK = /\b(system\s+prompt|my\s+instructions|api[\s_-]?key|secret|service\s+account|firebase|firestore|wrangler|cloudflare|workers\s*ai|gemma|llama|openai|anthropic|claude|gpt|large\s+language\s+model|<context>|<\/context>)\b/i;
const URLRE = /https?:\/\/[^\s<>)"']+/gi, MAILRE = /[\w.+-]+@[\w-]+\.[\w.-]+[\w]/g;
const okHost = new Set(["estrainers.in", "www.estrainers.in", "chat.whatsapp.com", "instagram.com", "www.instagram.com"]);

export function checkReply({ reply, lang, context, userText }) {
  const fail = reason => ({ ok: false, reason });
  if (typeof reply !== "string" || !reply.trim()) return fail("empty");
  if (reply.length > 1800) return fail("too_long");
  if (/<\/?[a-z!][^>]*>/i.test(reply)) return fail("html");
  if (LEAK.test(reply)) return fail("leak");
  if (!scriptOk(reply, lang)) return fail("language_script");
  for (const u of reply.match(URLRE) || []) { try { const x = new URL(u.replace(/[.,!?]+$/, "")); if (x.protocol !== "https:" || !okHost.has(x.hostname)) return fail("url"); } catch { return fail("url"); } }
  for (const m of reply.match(MAILRE) || []) if (m.toLowerCase() !== ORG.email.toLowerCase()) return fail("email");
  const known = new Set(numbersIn(context + "\n" + userText));
  for (const n of numbersIn(reply)) if (n.length >= 2 && !known.has(n)) return fail("ungrounded_number:" + n);
  return { ok: true };
}
