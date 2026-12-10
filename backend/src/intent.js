import { classify, detectLang, FOLLOW, REF, AGAIN, TOPIC_WORDS } from "./engine.js";
/* Stateless conversation context + intent overrides.
   The overrides fix gaps in the inherited classifier (owner/founder, Roman-Hindi team size, refund timing, privacy, fair play)
   without touching the frontend's own engine. */
const NEUTRAL = new Set(["UNKNOWN", "UNKNOWN2", "CLARIFY", "THANKS", "GREETING", "GENERAL_HELP"]);
const ANY = null;
const OVERRIDES = [
  // who owns / founded / runs ES Trainers (EN, Hinglish, Hindi, Gujarati). Never answered from model knowledge.
  [/\b(owner|owners|owns?|owned|ownership|malik|maalik|founder|founders|co-?founders?|ceo|managers?|proprietor|who\s+(started|created|founded|runs|run|owns|manages|is\s+behind|made)|kisne\s+(banaya|shuru|start|bnaya)|kaun\s+(chalata|chalate|banaya|chala\s+raha)|banane\s*wala|chalane\s*wala)\b|मालिक|संस्थापक|फाउंडर|ओनर|मैनेजर|માલિક|સ્થાપક|ફાઉન્ડર|ઓનર|મેનેજર/i, "OWNER_INFORMATION", ANY],
  // team size in Roman Hindi: "ek team mein kitne players hote hain", "team me kitne log chahiye", "kitne khiladi"
  [/\b(team|squad)\b[^.\n?]{0,25}\b(kitne|kitna|kitni|kithne)\b|\b(kitne|kitna|kithne)\b[^.\n?]{0,18}\b(player|players|log|khiladi|khilaadi|member|members|bande|banda|ladke|sadasya)\b|\b(player|players|log|khiladi|member|members)\b[^.\n?]{0,12}\b(chahiye|chahie|chaiye|hone\s+chahiye|lagte|lagenge|hote\s+hain|hote\s+h)\b|\bek\s+team\s+(mein|me|mai|main)\b|\bminimum\s+(players|members)\b|खिलाड़ी.{0,12}(कितने|चाहिए)|कितने\s*(खिलाड़ी|प्लेयर)|ટીમમાં\s*કેટલા|કેટલા\s*(ખેલાડી|પ્લેયર)/i, "TEAM_SIZE", new Set(["UNKNOWN", "REGISTRATION", "ELIGIBILITY", "TOURNAMENT_INFORMATION", "TEAM_NAME", "TOURNAMENT_RULES", "PLAYER_REPLACEMENT"])],
  // refund timing / "where is my refund" / refund status
  [/\brefunds?\b[^.\n?]{0,35}\b(kab|kitne\s+din|kitna\s+time|kitni\s+der|time|timeline|days?|how\s+long|how\s+many\s+days|when|kahan|kahaan|status|aayega|ayega|milega|milenge|process(ed|ing)?|initiated|credit(ed)?|reflect|aaya|nahi\s+aaya|not\s+received|pending)\b|\b(kab|kitne\s+din|how\s+long|how\s+many\s+days|when|how\s+soon)\b[^.\n?]{0,30}\brefunds?\b|\b(refunds?)\s+(nahi|nhi)\s+(aaya|mila)|रिफंड[^.\n?]{0,25}(कब|कितने\s*दिन|स्टेटस|कहाँ|नहीं)|રિફંડ[^.\n?]{0,25}(ક્યારે|કેટલા\s*દિવસ|સ્ટેટસ|ક્યાં)/i, "REFUND_STATUS", new Set(["REFUND", "CANCELLATION", "REFUND_ELIGIBILITY", "UNKNOWN", "PAYMENT", "TOURNAMENT_INFORMATION", "RESCHEDULING"])],
  [/\b(privacy|personal\s+(data|information|details)|data\s+(protection|collect\w*|delet\w*|policy|safe)|delete\s+my\s+(data|record|registration)|gdpr|what\s+(data|information)\s+do\s+you\s+(collect|store|keep)|mera\s+data|data\s+(kaun|kahan)|google\s+analytics|cookies?)\b|प्राइवेसी|गोपनीयता|પ્રાઇવસી|ગોપનીયતા/i, "PRIVACY", new Set(["UNKNOWN", "REGISTRATION", "TOURNAMENT_RULES", "ABOUT_ES_TRAINERS", "ELIGIBILITY", "CANCELLATION"])],
  [/\b(fair\s*play|cheat(s|ing|ers?)?|hack(s|er|ers|ing)?|teaming|team\s*up|exploit(s|ing)?|match\s+(fixing|manipulation)|report\s+(a\s+)?(player|team|cheater|hacker)|anti-?cheat|abus(e|ive))\b|चीटिंग|हैक|ફેર\s*પ્લે|ચીટ/i, "FAIR_PLAY", new Set(["UNKNOWN", "TOURNAMENT_RULES", "DISQUALIFICATION", "TOURNAMENT_RESULTS"])],
];
export function classifyWithOverrides(text) {
  const c = classify(text); let intent = c.intent, override = false;
  for (const [re, to, when] of OVERRIDES) if (re.test(text) && (when === ANY || when.has(intent))) { intent = to; override = true; break; }
  return { ...c, intent, override };
}
export function lastTopic(history) {
  for (let i = history.length - 2; i >= 0; i--) if (history[i].role === "user") { const c = classifyWithOverrides(history[i].content); if (!NEUTRAL.has(c.intent)) return c.intent; }
  return null;
}
export function languageOf(history) {
  const users = history.filter(m => m.role === "user");
  let prev = null;
  for (const m of users.slice(0, -1)) prev = detectLang(m.content, prev);
  return detectLang(users[users.length - 1].content, prev);
}
export function resolveIntent(text, history) {
  const c = classifyWithOverrides(text), last = lastTopic(history);
  let intent = c.intent;
  const noTopic = c.top <= 2 && !TOPIC_WORDS.test(c.text) && !c.override;
  if (last && noTopic) for (const [from, re, to] of FOLLOW) if (from.includes(last) && re.test(c.text)) { intent = to; break; }
  const followUp = intent === "UNKNOWN" && !!last && c.text.split(" ").length <= 8;   // "aur prize pool?", "uski entry fee?"
  return { intent, c, last, followUp, again: !!(last && noTopic && AGAIN.test(c.text)), vague: intent === "UNKNOWN" && c.text.split(" ").length <= 8 && REF.test(c.text) };
}

/* Confidence for the quota-saving FAQ route: a lone keyword ("squad", "payment") must not hijack an unrelated question,
   so every Latin-script content word must be generic/question/topic vocabulary. Unknown words send the question to the model. */
const GENERIC = new Set(("the and for you your are was were has have had does did not can could would should will shall what when where which who whom whose why how many much any some there their them they this that these those with from into about than then also just only very more most such too like need want know tell please help give show explain told ask asked get got let make made see use used using way kind " +
  "kya kaise kaisa kaisi kitne kitna kitni kab kahan kahaan kaun kyun kyu hai hain hota hote hoti hoga honge mein main mera meri mere aap aapka apna uska uski uske iska iski isme usme koi kuch kar karna karo kare karein kaun nahi nahin toh tha thi lekin liye lie ketla chhe che shu batao bataiye bataye " +
  "trainers trainer bgmi tournament tournaments team teams squad player players member members refund refunds payment payments paid pay register registered registration rules rule support contact policy process works work close closes closing deadline time timing number size name names fee fees entry cancel cancelled cancellation money status days day check owner founder manager free fire " +
  "din milega milenge aayega ayega aaya mila lagta lagega lagte lagenge samay ghante chahiye chahie hone hote hain log khiladi banda bande tak ayega").split(" "));
const forms = w => [w, w.replace(/s$/, ""), w.replace(/es$/, ""), w.replace(/ed$/, ""), w.replace(/d$/, ""), w.replace(/ing$/, ""), w.replace(/ing$/, "e")];
export const leftoverWords = text => (String(text).toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => w !== "es" && !forms(w).some(f => GENERIC.has(f)));
