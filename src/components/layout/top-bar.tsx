"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  Loader2,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { BiggerTextToggle } from "./bigger-text-toggle";
import { cn, formatRelative } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export interface TopBarUser {
  fullName: string;
  email: string | null;
  initial: string;
}

interface NotificationItem {
  id: string;
  complaint_id: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export function TopBar({
  user,
  onOpenMenu,
}: {
  user: TopBarUser;
  onOpenMenu: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [term, setTerm] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const debounce = useRef<number | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as {
        data?: { items?: NotificationItem[]; unreadCount?: number };
      };
      setNotifications(payload.data?.items ?? []);
      setUnread(payload.data?.unreadCount ?? 0);
    } catch {
      // The bell stays empty; it is not a blocking control.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadNotifications, 0);
    return () => window.clearTimeout(timer);
  }, [loadNotifications]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (bellRef.current && !bellRef.current.contains(target)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBellOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function runSearch(value: string) {
    const trimmed = value.trim();
    router.push(trimmed ? `/community?q=${encodeURIComponent(trimmed)}` : "/community");
  }

  function onTermChange(value: string) {
    setTerm(value);
    if (debounce.current) window.clearTimeout(debounce.current);
    if (pathname !== "/community") return;
    debounce.current = window.setTimeout(() => runSearch(value), 400);
  }

  async function markAllRead() {
    if (unread === 0 || marking) return;
    setMarking(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (response.ok) await loadNotifications();
    } finally {
      setMarking(false);
    }
  }

  async function openNotification(item: NotificationItem) {
    const href = item.complaint_id ? `/complaints/${item.complaint_id}` : "/complaints";
    setBellOpen(false);
    if (!item.is_read) {
      try {
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: [item.id] }),
        });
      } catch {
        // Navigation matters more than the read flag.
      }
    }
    router.push(href);
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } catch {
      // Even a failed sign-out leaves this page.
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-strong)] bg-[var(--page)]/95 backdrop-blur">
      <div className="flex items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] bg-white text-[var(--sidebar)] hover:bg-[var(--soft-fill)] md:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            runSearch(term);
          }}
          className="relative min-w-0 flex-1 sm:max-w-md"
        >
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-on-white)]"
            aria-hidden
          />
          <input
            type="search"
            value={term}
            onChange={(event) => onTermChange(event.target.value)}
            placeholder="Search issues, locations..."
            aria-label="Search issues and locations"
            className="h-12 w-full rounded-full border border-[var(--border-strong)] bg-white pl-11 pr-4 text-[15px] text-[var(--ink)] placeholder:text-[var(--muted-on-white)] focus:border-[var(--primary)]"
          />
        </form>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <BiggerTextToggle className="hidden sm:inline-flex" />

          <div className="relative" ref={bellRef}>
            <button
              type="button"
              onClick={() => {
                setBellOpen((open) => !open);
                if (!bellOpen) void loadNotifications();
              }}
              aria-expanded={bellOpen}
              aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              className="relative grid h-12 w-12 place-items-center rounded-full border border-[var(--border-strong)] bg-white text-[var(--sidebar)] hover:bg-[var(--soft-fill)]"
            >
              <Bell className="h-5 w-5" aria-hidden />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-[var(--error)] px-1 text-[11px] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </button>

            {bellOpen ? (
              <div className="absolute right-0 top-14 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-white shadow-[0_18px_40px_rgba(23,38,75,0.16)]">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)] px-4 py-3">
                  <p className="font-heading text-base font-bold text-[var(--sidebar)]">Notifications</p>
                  <button
                    type="button"
                    onClick={markAllRead}
                    disabled={unread === 0 || marking}
                    className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-[var(--primary)] disabled:opacity-50"
                  >
                    {marking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                    Mark all read
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-[var(--muted-on-white)]">
                    No notifications yet.
                  </p>
                ) : (
                  <ul className="max-h-80 divide-y divide-[var(--border-soft)] overflow-y-auto">
                    {notifications.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => void openNotification(item)}
                          className={cn(
                            "flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-[var(--soft-fill)]",
                            !item.is_read && "bg-[#f7faff]",
                          )}
                        >
                          <span className="flex items-center gap-2 text-sm font-semibold text-[var(--sidebar)]">
                            {!item.is_read ? (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" aria-hidden />
                            ) : null}
                            {item.title}
                          </span>
                          <span className="text-sm text-[var(--muted-on-white)]">{item.message}</span>
                          <span className="text-xs text-[var(--muted-on-white)]">
                            {formatRelative(item.created_at)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label="Account menu"
              className="flex min-h-12 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-white p-1 pr-2 text-[var(--sidebar)] hover:bg-[var(--soft-fill)]"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--primary)] font-heading text-sm font-bold text-white">
                {user.initial}
              </span>
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>

            {menuOpen ? (
              <div className="absolute right-0 top-14 z-40 w-64 overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-white py-2 shadow-[0_18px_40px_rgba(23,38,75,0.16)]">
                <div className="px-4 py-2">
                  <p className="truncate font-heading text-sm font-bold text-[var(--sidebar)]">
                    {user.fullName}
                  </p>
                  <p className="truncate text-xs text-[var(--muted-on-white)]">{user.email ?? ""}</p>
                </div>
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--soft-fill)]"
                >
                  <UserRound className="h-4 w-4" aria-hidden /> Profile
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center gap-2 px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--soft-fill)]"
                >
                  <Settings className="h-4 w-4" aria-hidden /> Settings
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  className="flex min-h-11 w-full items-center gap-2 px-4 text-left text-sm font-semibold text-[var(--ink)] hover:bg-[var(--soft-fill)] disabled:opacity-60"
                >
                  {signingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden />
                  )}
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
