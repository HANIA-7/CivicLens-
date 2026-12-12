"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LogOut, UserRound } from "lucide-react";
import { BiggerTextToggle } from "@/components/layout/bigger-text-toggle";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export function SettingsPanel({ email, fullName }: { email: string | null; fullName: string }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } catch {
      // The redirect below still leaves the page.
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="card-surface flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Account</h2>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-[var(--sidebar)]">Name</span>
          <p className="text-base text-[var(--ink)]">{fullName}</p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="account-email" className="text-sm font-semibold text-[var(--sidebar)]">
            Email
          </label>
          <input
            id="account-email"
            readOnly
            value={email ?? "No email on this account"}
            className="h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--page)] px-4 text-[15px] text-[var(--muted-on-white)]"
          />
          <p className="text-xs text-[var(--muted-on-white)]">
            Your sign-in email cannot be changed here.
          </p>
        </div>
        <Button asChild variant="outline" className="w-fit">
          <Link href="/profile">
            <UserRound aria-hidden />
            Open your profile
          </Link>
        </Button>
      </section>

      <section className="card-surface flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Text size</h2>
        <p className="text-sm text-[var(--muted-on-white)]">
          Make the text 20% bigger. Your choice is remembered on this device.
        </p>
        <BiggerTextToggle className="w-fit" />
      </section>

      <section className="card-surface flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Sign out</h2>
        <p className="text-sm text-[var(--muted-on-white)]">
          You will need your email and password to sign in again.
        </p>
        <Button onClick={signOut} disabled={signingOut} variant="outline" className="w-fit">
          {signingOut ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          ) : (
            <LogOut aria-hidden />
          )}
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </section>
    </div>
  );
}
