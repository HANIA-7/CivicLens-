"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Eye,
  LayoutDashboard,
  Loader2,
  LogOut,
  Map,
  PlusCircle,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { BiggerTextToggle } from "./bigger-text-toggle";

const LINKS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/map", label: "Map", icon: Map },
  { href: "/complaints", label: "My reports", icon: Eye },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export function SiteHeader({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } catch {
      // Even a failed sign-out clears the page state below.
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-strong)] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 font-heading text-lg font-bold text-[var(--navy)]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--navy)] text-white">
            <Eye className="h-5 w-5" aria-hidden />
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
                  "flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-[var(--soft-fill)] text-[var(--navy)]"
                    : "text-[var(--muted-text)] hover:bg-[var(--page)] hover:text-[var(--navy)]",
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
              className="flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--navy)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--slate)]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          <BiggerTextToggle />
          <Button asChild variant="action" size="sm" className="hidden sm:inline-flex">
            <Link href="/report">
              <PlusCircle aria-hidden />
              Report
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            disabled={signingOut}
            aria-label="Sign out"
          >
            {signingOut ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <LogOut aria-hidden />
            )}
            <span className="hidden lg:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
