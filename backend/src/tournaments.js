/* Phase 1: READ-ONLY, allow-listed public tournament data. Default OFF (FIRESTORE_LIVE != "true").
   Uses the Firestore REST API with GET only and NO credentials, so it can only read what the public Security Rules already allow;
   it never bypasses rules. Field handling follows the schema names you listed (date, entryFee, entryFeeInr, prizePool, prizePoolInr,
   status, maxTeams, registeredTeams) plus name/title/match/map. The real document shapes were NOT inspected: see MANUAL-STEPS.md. */
export const ALLOWED_FIELDS = ["name", "title", "status", "match", "map", "date", "startTime", "entryFee", "entryFeeInr", "prizePool", "prizePoolInr", "maxTeams", "registeredTeams"];
export const STATUSES = ["registration_open", "live", "completed"];          // the website's status values
export const DEADLINE_HOURS = 48;                                            // terms.html / bgmi.html: registration closes exactly 48 h before start (IST)
export const isTestTournament = id => /^bgmi-test-/i.test(String(id || ""));
const TTL_MS = 60_000;
let cache = { at: 0, key: "", data: null };

function fromValue(v) {
  if (!v || typeof v !== "object") return undefined;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  return undefined;   // maps/arrays/references are never exposed
}
export function mapDocs(docs) {
  const out = [];
  for (const d of docs || []) {
    const id = String(d.name || "").split("/").pop();
    const f = d.fields || {};
    if (isTestTournament(id) || isTestTournament(fromValue(f.id)) || isTestTournament(fromValue(f.tournamentId))) continue;   // hidden from players
    const t = { id };
    for (const k of ALLOWED_FIELDS) { const v = fromValue(f[k]); if (v !== undefined && v !== "") t[k] = v; }
    out.push(t);
  }
  return out;
}
const clean = (s, n = 60) => String(s).replace(/[\u0000-\u001F\u007F<>{}\[\]`]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const num = v => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatIST(ms) {          // Asia/Kolkata, 12-hour AM/PM (your stated site rule)
  const d = new Date(ms + 5.5 * 3600_000), h = d.getUTCHours(), h12 = h % 12 || 12;
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${h12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"} IST`;
}
const rupees = n => "₹" + n.toLocaleString("en-IN");
/* Start time: only an unambiguous instant (Firestore timestamp or ISO string with Z/offset) is trusted for deadline maths. */
export function parseStart(v) {
  if (typeof v !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(v)) return null;
  const ms = Date.parse(v); return Number.isFinite(ms) ? ms : null;
}
function money(inr, legacy, legacyIsInr, label) {
  const a = num(inr), b = num(legacy);
  if (a !== null && b !== null && a !== b && legacyIsInr) return { conflict: true, text: `${label}: records disagree, needs confirmation` };
  if (a !== null) return { value: a, text: `${label}: ${a === 0 ? "₹0 (free)" : rupees(a)}` };
  if (b !== null && legacyIsInr) return { value: b, text: `${label}: ${b === 0 ? "₹0 (free)" : rupees(b)}` };
  if (typeof legacy === "string" && legacy.trim()) return { text: `${label} (as published): ${clean(legacy, 30)}` };
  return { text: `${label}: not published` };
}
/* Applies the website's real rules: status values, 48 h deadline in IST, slots, card removed after start. */
export function normalizeTournament(t, now, opts = {}) {
  const legacyIsInr = opts.legacyFeeIsInr === true;
  const name = clean(t.name || t.title || t.id || "Tournament", 80);
  const status = STATUSES.includes(t.status) ? t.status : "unknown";
  const startMs = parseStart(t.date);
  const out = { name, status, startMs, lines: [] };
  const L = out.lines;
  L.push(`name: ${name}`, `status: ${status}`);
  if (t.match) L.push(`match: ${clean(t.match, 40)}`);
  if (t.map && !t.match) L.push(`map: ${clean(t.map, 40)}`);
  if (startMs !== null) L.push(`starts: ${formatIST(startMs)}`);
  else if (t.date) L.push(`date (as published, time zone unconfirmed): ${clean(t.date, 40)}`);
  if (t.startTime) L.push(`start time (as published): ${clean(t.startTime, 20)}`);
  const fee = money(t.entryFeeInr, t.entryFee, legacyIsInr, "entry fee"); L.push(fee.text);
  const prize = money(t.prizePoolInr, t.prizePool, legacyIsInr, "prize pool"); L.push(prize.text);
  const max = num(t.maxTeams), reg = num(t.registeredTeams); let full = false, slotsKnown = false;
  if (max !== null && reg !== null) {
    if (reg > max) L.push("slots: records disagree, needs confirmation");
    else { slotsKnown = true; full = reg >= max; L.push(`slots: ${reg} of ${max} teams registered, ${max - reg} left`); }
  }
  let reg_state;
  if (status === "unknown") reg_state = "unknown (status not recognised)";
  else if (status !== "registration_open") reg_state = `closed (tournament status is ${status})`;
  else if (startMs === null) reg_state = "unknown (start time not published in a verifiable form)";
  else if (now >= startMs - DEADLINE_HOURS * 3600_000) reg_state = "closed (the 48-hour deadline has passed)";
  else if (full) reg_state = "closed (all slots are filled)";
  else reg_state = `open until ${formatIST(startMs - DEADLINE_HOURS * 3600_000)}` + (slotsKnown ? "" : " (slot count not published)");
  L.push(`registration: ${reg_state}`);
  out.line = "- " + L.join("; ");
  return out;
}
export async function loadTournaments(env, fetchImpl = fetch, now = Date.now()) {
  if (env.FIRESTORE_LIVE !== "true") return { live: false, reason: "disabled", tournaments: [] };
  const project = env.FIRESTORE_PROJECT_ID || "bgmi-firebase";
  const key = project;
  if (cache.data && cache.key === key && now - cache.at < TTL_MS) return cache.data;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/tournaments?pageSize=50`;
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 4000);
    const res = await fetchImpl(url, { method: "GET", signal: c.signal, headers: { Accept: "application/json" } });
    clearTimeout(t);
    if (!res.ok) return { live: false, reason: "http_" + res.status, tournaments: [] };   // fail closed
    const body = await res.json();
    const norm = mapDocs(body.documents).map(t => normalizeTournament(t, now, { legacyFeeIsInr: env.LEGACY_FEE_IS_INR === "true" }))
      .filter(t => t.startMs === null || t.startMs > now)               // the website removes the card once the start time passes
      .sort((a, b) => (a.startMs ?? Infinity) - (b.startMs ?? Infinity));
    const data = { live: true, asOf: new Date(now).toISOString(), tournaments: norm };
    cache = { at: now, key, data };
    return data;
  } catch { return { live: false, reason: "error", tournaments: [] }; }
}
export const _resetCache = () => { cache = { at: 0, key: "", data: null }; };
export function tournamentContext(data) {
  if (!data.live) return "";
  if (!data.tournaments.length) return "LIVE TOURNAMENT DATA: no upcoming public tournament is listed right now.";
  const names = data.tournaments.map(t => t.name.toLowerCase());
  const dup = names.length !== new Set(names).size;
  return "LIVE TOURNAMENT DATA (public, read-only, as of " + formatIST(Date.parse(data.asOf)) + "; upcoming first). Registration state already applies the 48-hour rule:\n" + data.tournaments.map(t => t.line).join("\n")
    + (dup ? "\nCONFLICT: more than one record shares the same tournament name, so details for that name need confirmation. Say so and point to support instead of choosing one." : "");
}
