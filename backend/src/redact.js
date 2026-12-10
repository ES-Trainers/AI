/* Heuristic input redaction BEFORE any model call. Regexes are not a privacy guarantee (see SECURITY.md). */
function luhn(d) { let s = 0, a = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (a) { n *= 2; if (n > 9) n -= 9; } s += n; a = !a; } return s % 10 === 0; }
const SECRET_NEAR = /\b(otp|one\s*time\s*password|password|passcode|pin|cvv|cvc)\b\W{0,12}(is|hai|che|:|=|-)?\W{0,6}[A-Za-z0-9@#$!*]{3,}/i;
const CARD = /\b(?:\d[ -]?){13,19}\b/g;
export function redact(text) {
  const found = new Set(); let blocked = false;
  let t = text.replace(CARD, m => { const d = m.replace(/\D/g, ""); if (d.length >= 13 && d.length <= 19 && luhn(d)) { found.add("card"); blocked = true; return "[CARD]"; } return m; });
  if (/\b(otp|password|passcode|cvv|cvc|upi\s*pin|atm\s*pin)\b\W{0,12}(is|hai|che|:|=|-)?\W{0,6}\d{3,8}\b/i.test(t) || /\b(my|mera|meri|mari|maro)\s+(otp|password|pin|cvv)\b.{0,12}\b\w*\d{3,}/i.test(t)) { found.add("secret"); blocked = true; }
  t = t.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, () => { found.add("email"); return "[EMAIL]"; })
       .replace(/\b(?:pay|order|rfnd|refund|rzp|txn)_[A-Za-z0-9]{6,}\b/gi, () => { found.add("payment_id"); return "[PAYMENT_ID]"; })
       .replace(/(?:\+?91[\s-]?)?\b[6-9]\d{9}\b/g, () => { found.add("phone"); return "[PHONE]"; })
       .replace(/\b\d{8,}\b/g, () => { found.add("long_number"); return "[NUMBER]"; });
  return { text: t, found: [...found], blocked };
}
