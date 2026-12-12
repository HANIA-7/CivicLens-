/**
 * Who opens which report. Every signed-in person can read a non-rejected
 * report, so every popup gets a link. Admins keep the admin view. The public
 * home map sets its own `anonymous` option and shows no links at all.
 */
export function reportLink(params: {
  id: string;
  isOwner?: boolean | null;
  isAdmin?: boolean | null;
}): string {
  if (params.isAdmin) return `/admin/complaints/${params.id}`;
  return `/complaints/${params.id}`;
}
