/**
 * Who may open which report. The server still enforces this; the helper keeps
 * every map popup, list and card consistent.
 */
export function reportLink(params: {
  id: string;
  isOwner?: boolean | null;
  isAdmin?: boolean | null;
}): string | null {
  if (params.isAdmin) return `/admin/complaints/${params.id}`;
  if (params.isOwner) return `/complaints/${params.id}`;
  return null;
}

/** Popup copy when a citizen may not open the report. */
export const REPORTER_ONLY_NOTE = "Only the reporter can open details";
