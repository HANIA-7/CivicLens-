import { requireUser } from "@/server/guards";
import { getSupabaseAdmin } from "@/server/supabase-admin";
import { ProfileForm } from "@/components/forms/profile-form";
import { PageHeader } from "@/components/layout/page-parts";
import { ShieldCheck } from "lucide-react";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("profiles")
    .select("phone")
    .eq("id", user.id)
    .maybeSingle();
  const phone = ((data as { phone: string | null } | null)?.phone ?? null) as string | null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Your profile"
        description="Your name and your contact number. Your role is managed by CivicLens admins."
      />

      <section className="flex flex-col gap-4 rounded-[20px] border border-[var(--border-strong)] bg-white p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Account details</h2>
        <ProfileForm fullName={user.fullName} phone={phone} />
        <dl className="grid gap-3 border-t border-[var(--border-strong)] pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--muted-text)]">Email</dt>
            <dd className="font-semibold text-[var(--navy)]">{user.email ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--muted-text)]">Role</dt>
            <dd className="flex items-center gap-1 font-semibold capitalize text-[var(--navy)]">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {user.role}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
