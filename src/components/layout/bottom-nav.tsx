"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, MoreHorizontal } from "lucide-react";
import type { NavRole } from "@/lib/navigation";
import { bottomPrimaryFor, isNavActive } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Phone navigation. Every item comes from the shared navigation config. */
export function BottomNav({ role, onMore }: { role: NavRole; onMore: () => void }) {
  const pathname = usePathname();
  const items = bottomPrimaryFor(role);
  const left = items.slice(0, Math.ceil(items.length / 2));
  const right = items.slice(Math.ceil(items.length / 2));

  return (
    <nav
      aria-label="Bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border-strong)] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-stretch px-2 py-1">
        {left.map((item) => (
          <NavItem key={item.href} {...item} active={isNavActive(pathname, item)} />
        ))}

        <Link
          href="/report"
          className="mx-1 flex min-h-14 min-w-14 -translate-y-4 flex-col items-center justify-center rounded-full bg-[var(--sidebar)] px-3 text-white shadow-lg hover:bg-[var(--sidebar-hover)]"
          aria-label="Report a problem"
        >
          <Camera className="h-6 w-6" aria-hidden />
          <span className="text-[11px] font-bold">Report</span>
        </Link>

        {right.map((item) => (
          <NavItem key={item.href} {...item} active={isNavActive(pathname, item)} />
        ))}

        <button
          type="button"
          onClick={onMore}
          className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-semibold text-[var(--muted-on-white)]"
          aria-label="More pages"
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden />
          More
        </button>
      </div>
    </nav>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Camera;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-semibold",
        active ? "text-[var(--primary)]" : "text-[var(--muted-on-white)]",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "text-[var(--primary)]")} aria-hidden />
      <span className="truncate">{label.split(" ")[0]}</span>
    </Link>
  );
}
