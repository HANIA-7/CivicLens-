"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Eye, LogOut, Map, PlusCircle, LayoutDashboard, UserRound, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/report", label: "Report", icon: PlusCircle },
  { href: "/complaints", label: "My reports", icon: Eye },
  { href: "/map", label: "Map", icon: Map },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function SiteHeader({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--pale-mist)] bg-[var(--cloud)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-2 font-heading font-bold text-[var(--navy)]">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--slate-ink)] text-white">
            <Eye className="h-4 w-4" aria-hidden />
          </span>
          CivicLens
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--pale-mist)] text-[var(--navy)]"
                    : "text-[var(--muted-text)] hover:bg-[var(--pale-mist)]/40",
                )}
              >
                <link.icon className="h-4 w-4" aria-hidden />
                {link.label}
              </Link>
            );
          })}
          {isAdmin ? (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 rounded-full bg-[var(--navy)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--slate-ink)]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Admin
            </Link>
          ) : null}
        </nav>

        <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out">
          <LogOut className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>

      <nav aria-label="Mobile" className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden">
        {LINKS.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium",
                active ? "bg-[var(--pale-mist)] text-[var(--navy)]" : "text-[var(--muted-text)]",
              )}
            >
              <link.icon className="h-3.5 w-3.5" aria-hidden />
              {link.label}
            </Link>
          );
        })}
        {isAdmin ? (
          <Link href="/admin" className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--navy)] px-3 py-1.5 text-xs font-medium text-white">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
            Admin
          </Link>
        ) : null}
      </nav>
    </header>
  );
}
