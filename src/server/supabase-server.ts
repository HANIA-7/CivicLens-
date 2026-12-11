import "server-only";
import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";
import { serviceUnavailable } from "./errors";

function requireClientEnv() {
  const url = env.supabaseUrl;
  const key = env.supabasePublishableKey;
  if (!url || !key) {
    throw serviceUnavailable("Supabase is not configured on this deployment.");
  }
  return { url, key };
}

/** Cookie-aware Supabase client for route handlers and server components. */
export async function createSupabaseServerClient() {
  const { url, key } = requireClientEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component; middleware refreshes the session.
        }
      },
    },
  });
}

/** Origin of the current request, used to build auth redirects. */
export async function getRequestOrigin(): Promise<string> {
  const configured = env.siteUrl;
  if (configured) return configured.replace(/\/$/, "");

  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin.replace(/\/$/, "");

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}
