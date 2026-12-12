"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Camera,
  Eye,
  ListFilter,
  LayoutDashboard,
  Map,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CITIZEN_LEFT = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/map", label: "Map", icon: Map },
];
const CITIZEN_RIGHT = [
  { href: "/complaints", label: "Reports", icon: Eye },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const ADMIN_ITEMS = [
  { href: "/admin", label: "Overview", icon: ShieldCheck },
  { href: "/admin/complaints", label: "Queue", icon: ListFilter },
  { href: "/admin/map", label: "Map", icon: Map },
  { href: "/admin/analytics", label: "Stats", icon: BarChart3 },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard" || href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Map;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-semibold",
        active ? "text-[var(--navy)]" : "text-[var(--muted-text)]",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "text-[var(--orange)]")} aria-hidden />
      {label}
    </Link>
  );
}

/** Phone navigation: labelled icons and one large orange Report button. */
export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-strong)] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {isAdmin ? (
        <div className="mx-auto flex max-w-md items-stretch px-2 py-1">
          {ADMIN_ITEMS.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
          ))}
        </div>
      ) : (
        <div className="mx-auto flex max-w-md items-stretch px-2 py-1">
          {CITIZEN_LEFT.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
          ))}
          <Link
            href="/report"
            className="mx-1 flex min-h-14 min-w-14 -translate-y-4 flex-col items-center justify-center rounded-full bg-[var(--orange)] px-4 text-white shadow-lg"
            aria-label="Report a problem"
          >
            <Camera className="h-6 w-6" aria-hidden />
            <span className="text-[10px] font-bold">Report</span>
          </Link>
          {CITIZEN_RIGHT.map((item) => (
            <NavItem key={item.href} {...item} active={isActive(pathname, item.href)} />
          ))}
        </div>
      )}
    </nav>
  );
}
