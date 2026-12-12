import {
  BarChart3,
  Camera,
  ClipboardList,
  FileText,
  LayoutDashboard,
  ListFilter,
  Map,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavRole = "citizen" | "admin";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: NavRole[];
  /** True when only the exact path should mark the item active. */
  exact?: boolean;
}

/**
 * The only navigation list in the app. The sidebar, the drawer, the tablet
 * layout and the phone bottom bar all read it, so they cannot disagree.
 */
export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["citizen", "admin"], exact: true },
  { href: "/complaints", label: "My Reports", icon: FileText, roles: ["citizen", "admin"] },
  { href: "/report", label: "Report a Problem", icon: Camera, roles: ["citizen", "admin"] },
  { href: "/community", label: "Community Reports", icon: Users, roles: ["citizen", "admin"] },
  { href: "/map", label: "Map", icon: Map, roles: ["citizen", "admin"] },
  { href: "/analytics", label: "Analytics", icon: BarChart3, roles: ["citizen", "admin"] },
  { href: "/profile", label: "Profile", icon: UserRound, roles: ["citizen", "admin"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["citizen", "admin"] },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Admin home", icon: LayoutDashboard, roles: ["admin"], exact: true },
  { href: "/admin/complaints", label: "Fix these first", icon: ListFilter, roles: ["admin"], exact: true },
  { href: "/admin/reports", label: "All complaints", icon: ClipboardList, roles: ["admin"] },
  { href: "/admin/map", label: "Admin map", icon: Map, roles: ["admin"] },
  { href: "/admin/analytics", label: "Admin analytics", icon: BarChart3, roles: ["admin"] },
];

export function mainNavFor(role: NavRole): NavItem[] {
  return MAIN_NAV.filter((item) => item.roles.includes(role));
}

export function adminNavFor(role: NavRole): NavItem[] {
  return role === "admin" ? ADMIN_NAV : [];
}

export function allNavFor(role: NavRole): NavItem[] {
  return [...mainNavFor(role), ...adminNavFor(role)];
}

/** Items shown in the phone bottom bar. The Report button is separate. */
export const BOTTOM_PRIMARY: Record<NavRole, string[]> = {
  citizen: ["/dashboard", "/community", "/map"],
  admin: ["/admin", "/admin/complaints", "/admin/map"],
};

export function bottomPrimaryFor(role: NavRole): NavItem[] {
  const all = allNavFor(role);
  return BOTTOM_PRIMARY[role]
    .map((href) => all.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item));
}

/** Everything not in the bottom bar, shown in the "More" drawer on phones. */
export function drawerItemsFor(role: NavRole): NavItem[] {
  const primary = new Set([...BOTTOM_PRIMARY[role], "/report"]);
  return allNavFor(role).filter((item) => !primary.has(item.href));
}

export function isNavActive(pathname: string, item: Pick<NavItem, "href" | "exact">): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** The one word used for the analytics page in every layout. */
export const ANALYTICS_LABEL = "Analytics";
