"use client";

import { useState } from "react";
import { AppSidebar, SidebarContent } from "./app-sidebar";
import { TopBar } from "./top-bar";
import { BottomNav } from "./bottom-nav";
import type { NavRole } from "@/lib/navigation";

export interface ShellUser {
  id: string;
  fullName: string;
  email: string | null;
  role: NavRole;
}

function initialOf(name: string, email: string | null) {
  const source = name.trim() || email || "C";
  return source.charAt(0).toUpperCase();
}

export function AppShell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const role = user.role;

  return (
    <div className="flex min-h-screen bg-[var(--page)]">
      <AppSidebar role={role} />

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[var(--sidebar)]/55"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <SidebarContent role={role} onNavigate={() => setDrawerOpen(false)} onClose={() => setDrawerOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          user={{ fullName: user.fullName, email: user.email, initial: initialOf(user.fullName, user.email) }}
          onOpenMenu={() => setDrawerOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          <div className="page-enter">{children}</div>
        </main>
        <BottomNav role={role} onMore={() => setDrawerOpen(true)} />
      </div>
    </div>
  );
}
