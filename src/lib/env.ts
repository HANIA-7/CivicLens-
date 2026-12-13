/** Trimmed, presence-checked environment access. Never log the values. */
function read(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export const env = {
  get supabaseUrl() {
    return read("NEXT_PUBLIC_SUPABASE_URL");
  },
  get supabasePublishableKey() {
    return read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  },
  get supabaseSecretKey() {
    return read("SUPABASE_SECRET_KEY");
  },
  get geminiApiKey() {
    return read("GEMINI_API_KEY");
  },
  get geminiModel() {
    return read("GEMINI_MODEL");
  },
  /** Optional comma-separated override of the built-in model chain. */
  get aiModelChain() {
    return read("AI_MODEL_CHAIN");
  },
  get maptilerKey() {
    return read("NEXT_PUBLIC_MAPTILER_API_KEY");
  },
  get siteUrl() {
    return read("NEXT_PUBLIC_SITE_URL");
  },
};

export const REQUIRED_ENV_NAMES = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "NEXT_PUBLIC_MAPTILER_API_KEY",
] as const;

/** Which variables are present. Never returns values. */
export function envPresence() {
  const presence: Record<string, boolean> = {};
  for (const name of REQUIRED_ENV_NAMES) presence[name] = read(name) !== undefined;
  presence.NEXT_PUBLIC_SITE_URL = read("NEXT_PUBLIC_SITE_URL") !== undefined;
  presence.DATABASE_URL = read("DATABASE_URL") !== undefined;
  presence.AI_MODEL_CHAIN = read("AI_MODEL_CHAIN") !== undefined;
  return presence;
}

export function requireEnv(name: "supabaseUrl" | "supabaseSecretKey" | "geminiApiKey") {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${envNameFor(name)}`);
  }
  return value;
}

function envNameFor(key: string) {
  switch (key) {
    case "supabaseUrl":
      return "NEXT_PUBLIC_SUPABASE_URL";
    case "supabaseSecretKey":
      return "SUPABASE_SECRET_KEY";
    case "geminiApiKey":
      return "GEMINI_API_KEY";
    default:
      return key;
  }
}
