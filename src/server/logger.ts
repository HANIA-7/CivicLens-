type Level = "info" | "warn" | "error";

const SENSITIVE_KEYS = [
  "password",
  "token",
  "key",
  "secret",
  "authorization",
  "apikey",
  "api_key",
  "email",
  "signedurl",
  "signed_url",
];

function sanitise(value: unknown, depth = 0): unknown {
  if (depth > 3) return "[deep]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    if (value.includes("sb_secret") || value.includes("AIza")) return "[redacted]";
    return value.length > 400 ? `${value.slice(0, 400)}…` : value;
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => sanitise(item, depth + 1));

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (SENSITIVE_KEYS.some((sensitive) => lower.includes(sensitive))) {
      output[key] = "[redacted]";
      continue;
    }
    output[key] = sanitise(entry, depth + 1);
  }
  return output;
}

function write(level: Level, message: string, context?: Record<string, unknown>) {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    message,
    ...(context ? { context: sanitise(context) as Record<string, unknown> } : {}),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => write("info", message, context),
  warn: (message: string, context?: Record<string, unknown>) => write("warn", message, context),
  error: (message: string, context?: Record<string, unknown>) => write("error", message, context),
};

/** Removes anything that looks like a key or token from stored error text. */
export function sanitiseErrorMessage(error: unknown, fallback = "AI analysis failed"): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (!raw) return fallback;
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, "[redacted]")
    .replace(/sb_[a-z]+_[0-9A-Za-z\-_]{10,}/g, "[redacted]")
    .replace(/key=[^&\s]+/gi, "key=[redacted]")
    .replace(/\s+/g, " ")
    .slice(0, 300);
}
