"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, X } from "lucide-react";
import type { NavItem, NavRole } from "@/lib/navigation";
import { adminNavFor, isNavActive, mainNavFor } from "@/lib/navigation";
import { cn } from "@/lib/utils";

function NavLink({
  item,
  active,
  onNavigate,
  compact,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
  compact: boolean;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={compact ? item.label : undefined}
      className={cn(
        "group flex min-h-12 items-center gap-3 rounded-2xl text-[15px] font-semibold transition-colors duration-200",
        compact ? "justify-center px-0 lg:justify-start lg:px-3.5" : "px-3.5",
        active
          ? "bg-[var(--primary)] text-white shadow-[0_8px_18px_rgba(49,95,234,0.35)]"
          : "text-white/80 hover:bg-white/10 hover:text-white",
      )}
    >
      <item.icon className={cn("h-5 w-5 shrink-0", active ? "text-white" : "text-white/75")} aria-hidden />
      <span
        className={cn(
          "truncate",
          compact && "md:sr-only lg:not-sr-only",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}

export function SidebarContent({
  role,
  onNavigate,
  onClose,
  variant = "plain",
  compact = false,
}: {
  role: NavRole;
  onNavigate?: () => void;
  onClose?: () => void;
  /** "image" is the fixed tablet/laptop sidebar; "plain" is the phone drawer. */
  variant?: "plain" | "image";
  /** Hides the labels and tagline on tablet widths, so the menu fits as icons. */
  compact?: boolean;
}) {
  const pathname = usePathname();
  const main = mainNavFor(role);
  const admin = adminNavFor(role);

  return (
    <div
      className={cn(
        "relative flex h-full min-h-0 flex-col",
        variant === "image" ? "sidebar-image" : "bg-[var(--sidebar)]",
      )}
    >
      {variant === "image" ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[rgba(23,43,85,0.82)] via-[rgba(23,43,85,0.55)] to-[rgba(23,43,85,0.18)]"
        />
      ) : null}

      <div
        className={cn(
          "relative flex items-center gap-2 px-3 py-5",
          compact ? "justify-center lg:justify-between" : "justify-between",
          compact ? "lg:px-5" : "px-5",
        )}
      >
        <Link
          href={role === "admin" ? "/admin" : "/dashboard"}
          onClick={onNavigate}
          className="flex items-center gap-3 font-heading text-xl font-bold text-white"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-white">
            <MapPin className="h-5 w-5" aria-hidden />
          </span>
          <span className={cn(compact && "md:sr-only lg:not-sr-only")}>CivicLens</span>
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

      <nav
        aria-label="Main"
        className="slim-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 lg:px-3"
      >
        <ul className="flex flex-col gap-1">
          {main.map((item) => (
            <li key={item.href}>
              <NavLink
                item={item}
                active={isNavActive(pathname, item)}
                onNavigate={onNavigate}
                compact={compact}
              />
            </li>
          ))}
        </ul>

        {admin.length > 0 ? (
          <div className="mt-4">
            <p
              className={cn(
                "px-4 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-white/55",
                compact && "md:sr-only lg:not-sr-only",
              )}
            >
              Admin
            </p>
            <ul className="flex flex-col gap-1">
              {admin.map((item) => (
                <li key={item.href}>
                  <NavLink
                    item={item}
                    active={isNavActive(pathname, item)}
                    onNavigate={onNavigate}
                    compact={compact}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className={cn("relative shrink-0", compact && "md:hidden lg:block")}>
        <p className="px-4 pb-4 pt-2 text-center text-xs italic text-white/80">
          A cleaner, safer and smarter city
        </p>
      </div>
    </div>
  );
}

/** Fixed navy sidebar: icons on tablets, full menu on laptops. */
export function AppSidebar({ role }: { role: NavRole }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[76px] shrink-0 md:block lg:w-64">
      <SidebarContent role={role} variant="image" compact />
    </aside>
  );
}
