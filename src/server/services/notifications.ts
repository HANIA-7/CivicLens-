import "server-only";
import type { SessionUserLike } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";

export interface NotificationItem {
  id: string;
  complaint_id: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationList {
  items: NotificationItem[];
  unreadCount: number;
}

const COLUMNS = "id, complaint_id, title, message, is_read, created_at";

/** Only the viewer's own rows, read with the server client. */
export async function listNotifications(viewer: SessionUserLike, limit = 20): Promise<NotificationList> {
  const admin = getSupabaseAdmin();
  const [list, unread] = await Promise.all([
    admin
      .from("notifications")
      .select(COLUMNS)
      .eq("user_id", viewer.id)
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(limit, 1), 50)),
    admin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", viewer.id)
      .eq("is_read", false),
  ]);

  if (list.error || unread.error) {
    logger.error("Could not load notifications", { message: list.error?.message ?? unread.error?.message });
    throw new AppError("INTERNAL_ERROR", "Could not load your notifications");
  }

  return {
    items: (list.data ?? []) as unknown as NotificationItem[],
    unreadCount: unread.count ?? 0,
  };
}

/**
 * Marks the viewer's notifications read. The user_id filter is always applied,
 * so a wrong id cannot touch somebody else's row.
 */
export async function markNotificationsRead(
  viewer: SessionUserLike,
  input: { ids?: string[]; all?: boolean },
): Promise<{ updated: number }> {
  if (!input.all && (!input.ids || input.ids.length === 0)) {
    return { updated: 0 };
  }

  const admin = getSupabaseAdmin();
  let query = admin
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", viewer.id)
    .eq("is_read", false);

  if (!input.all) query = query.in("id", input.ids as string[]);

  const { data, error } = await query.select("id");
  if (error) {
    logger.error("Could not mark notifications read", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not update your notifications");
  }

  return { updated: data?.length ?? 0 };
}
