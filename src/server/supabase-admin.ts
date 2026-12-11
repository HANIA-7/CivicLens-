import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { serviceUnavailable } from "./errors";

let adminClient: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS, so every caller must do its own
 * authentication and authorisation checks first.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) return adminClient;

  const url = env.supabaseUrl;
  const key = env.supabaseSecretKey;
  if (!url || !key) {
    throw serviceUnavailable(
      "The database is not configured. Missing Supabase server credentials.",
    );
  }

  adminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminClient;
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(env.supabaseUrl && env.supabaseSecretKey);
}
