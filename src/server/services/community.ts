import "server-only";
import { z } from "zod";
import { CATEGORIES, STATUSES } from "@/lib/constants";
import type { Category, Severity, Status } from "./types";
import { getSupabaseAdmin } from "../supabase-admin";
import { AppError } from "../errors";
import { logger } from "../logger";
import { createSignedImageUrls } from "./storage";

export const communityQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.enum(CATEGORIES).optional(),
  status: z.enum(STATUSES.filter((status) => status !== "rejected") as [Status, ...Status[]]).optional(),
  sort: z.enum(["newest", "supported", "priority"]).default("newest"),
  page: z.coerce.number().int().min(1).max(200).default(1),
});

export type CommunityQuery = z.infer<typeof communityQuerySchema>;

/** Public card fields. No user id, name, email or admin field. */
export interface CommunityReport {
  id: string;
  title: string;
  category: Category;
  status: Status;
  severity: Severity | null;
  priority_score: number;
  supporters_count: number;
  address_text: string | null;
  created_at: string;
  image_url: string | null;
}

export interface CommunityPage {
  items: CommunityReport[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const PAGE_SIZE = 12;
const COLUMNS =
  "id, title, category, status, severity, priority_score, supporters_count, address_text, created_at, image_path";

function cleanTerm(value: string | undefined) {
  const term = (value ?? "").replace(/[%,()]/g, " ").trim();
  return term.length >= 2 ? term : "";
}

export async function listCommunityReports(query: CommunityQuery): Promise<CommunityPage> {
  const admin = getSupabaseAdmin();
  const page = query.page;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let request = admin
    .from("complaints")
    .select(COLUMNS, { count: "exact" })
    .neq("status", "rejected");

  if (query.category) request = request.eq("category", query.category);
  if (query.status) request = request.eq("status", query.status);

  const term = cleanTerm(query.q);
  if (term) {
    request = request.or(
      `title.ilike.%${term}%,description.ilike.%${term}%,address_text.ilike.%${term}%`,
    );
  }

  switch (query.sort) {
    case "supported":
      request = request
        .order("supporters_count", { ascending: false })
        .order("created_at", { ascending: false });
      break;
    case "priority":
      request = request
        .order("priority_score", { ascending: false })
        .order("created_at", { ascending: false });
      break;
    default:
      request = request.order("created_at", { ascending: false });
  }

  const { data, error, count } = await request.range(from, to);
  if (error) {
    logger.error("Community list failed", { message: error.message });
    throw new AppError("INTERNAL_ERROR", "Could not load community reports");
  }

  const rows = (data ?? []) as unknown as Array<CommunityReport & { image_path: string }>;
  const urls = await createSignedImageUrls(rows.map((row) => row.image_path));
  const total = count ?? rows.length;

  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      status: row.status,
      severity: row.severity,
      priority_score: Number(row.priority_score ?? 0),
      supporters_count: Number(row.supporters_count ?? 0),
      address_text: row.address_text,
      created_at: row.created_at,
      image_url: urls.get(row.image_path) ?? null,
    })),
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
