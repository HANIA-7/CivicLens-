import "server-only";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./supabase-server";
import { getSupabaseAdmin } from "./supabase-admin";
import { forbidden, notFound, unauthenticated } from "./errors";
import { logger } from "./logger";
import type { Role } from "@/types";

export interface SessionUser {
  id: string;
  email: string | null;
  fullName: string;
  role: Role;
}

interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  role: Role | null;
}

/**
 * Verifies the session on the server and loads the role from the profiles
 * table. Wrapped in cache() so a layout and its page share one lookup per
 * request. Mutations still call requireUser/requireAdmin directly.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return loadProfile(data.user);
});

async function loadProfile(user: User): Promise<SessionUser> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  if (error) {
    logger.error("Could not load profile", { message: error.message });
    // Without a readable profile we cannot know the role: treat as citizen.
    return {
      id: user.id,
      email: user.email ?? null,
      fullName: user.email?.split("@")[0] ?? "Citizen",
      role: "citizen",
    };
  }

  return {
    id: user.id,
    email: data?.email ?? user.email ?? null,
    fullName: data?.full_name?.trim() || user.email?.split("@")[0] || "Citizen",
    role: data?.role === "admin" ? "admin" : "citizen",
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw unauthenticated();
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw forbidden("Admin access is required for this action");
  return user;
}

export function isAdmin(user: SessionUser | null | undefined): boolean {
  return user?.role === "admin";
}

/** Owner or admin only. */
export function assertOwnerOrAdmin(user: SessionUser, ownerId: string) {
  if (user.role === "admin") return;
  if (user.id !== ownerId) throw forbidden();
}

export function assertOwner(user: SessionUser, ownerId: string) {
  if (user.id !== ownerId) throw forbidden("Only the reporter can change this report");
}

export function assertExists<T>(value: T | null | undefined, message = "Not found"): T {
  if (value === null || value === undefined) throw notFound(message);
  return value;
}
