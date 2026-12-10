export const LIMITS = {
  MAX_BODY_BYTES: 16 * 1024,
  MAX_MESSAGES: 12,            // the frontend sends at most 12 (MAX_HISTORY)
  MAX_USER_CHARS: 1000,        // matches the textarea maxlength
  MAX_ASSISTANT_CHARS: 4000,   // matches the frontend validator
  MAX_REPLY_CHARS: 1800,
  AI_TIMEOUT_MS: 20000,
  AI_MAX_TOKENS: 450,
  HISTORY_TURNS_TO_MODEL: 6,
  RATE_PER_MIN: 8,
  RATE_PER_HOUR: 60,
  AI_SOFT_DAILY_PER_ISOLATE: 300,
  AI_PER_IP_PER_DAY: 25,       // per isolate; beyond this the player still gets the FAQ answer
  BREAKER_MINUTES: 15,         // after a quota error the model is not called again for this long (per isolate)
  CACHE_TTL_MS: 10 * 60_000,
  CACHE_MAX: 200,
  FAQ_FIRST_MAX_WORDS: 14,
};

export const DEFAULT_ORIGINS = ["https://estrainers.in", "https://www.estrainers.in"];
export const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";

export function allowedOrigins(env) {
  const list = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const out = new Set(list.length ? list : DEFAULT_ORIGINS);
  if (env.ALLOW_LOCALHOST === "true") { out.add("http://localhost:8080"); out.add("http://localhost:5500"); out.add("http://127.0.0.1:5500"); }
  return out;
}
