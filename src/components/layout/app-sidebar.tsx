"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, X } from "lucide-react";
import type { NavItem, NavRole } from "@/lib/navigation";
import { adminNavFor, isNavActive, mainNavFor } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { SkylineNight } from "@/components/illustrations/skyline";

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition-colors duration-200",
        active
          ? "bg-[var(--primary)] text-white shadow-[0_8px_18px_rgba(49,95,234,0.35)]"
          : "text-white/75 hover:bg-white/10 hover:text-white",
      )}
    >
      <item.icon className={cn("h-5 w-5 shrink-0", active ? "text-white" : "text-white/70")} aria-hidden />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function SidebarContent({
  role,
  onNavigate,
  onClose,
}: {
  role: NavRole;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const main = mainNavFor(role);
  const admin = adminNavFor(role);

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[var(--sidebar)] to-[#12203f]">
      <div className="flex items-center justify-between gap-2 px-5 py-5">
        <Link
          href={role === "admin" ? "/admin" : "/dashboard"}
          onClick={onNavigate}
          className="flex items-center gap-3 font-heading text-xl font-bold text-white"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--primary)] text-white">
            <MapPin className="h-5 w-5" aria-hidden />
          </span>
          CivicLens
        </Link>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        ) : null}
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="flex flex-col gap-1">
          {main.map((item) => (
            <li key={item.href}>
              <NavLink item={item} active={isNavActive(pathname, item)} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>

        {admin.length > 0 ? (
          <div className="mt-5">
            <p className="px-4 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-white/45">
              Admin
            </p>
            <ul className="flex flex-col gap-1">
              {admin.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} active={isNavActive(pathname, item)} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className="mt-auto">
        <SkylineNight className="h-16 w-full" />
        <p className="px-5 pb-4 pt-1 text-center text-xs italic text-white/60">
          A cleaner, safer and smarter city
        </p>
      </div>
    </div>
  );
}

/** Fixed navy sidebar for laptop and table screens. */
export function AppSidebar({ role }: { role: NavRole }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
      <SidebarContent role={role} />
    </aside>
  );
}
