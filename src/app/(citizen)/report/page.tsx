import { requireUser } from "@/server/guards";
import { getSupabaseAdmin } from "@/server/supabase-admin";
import { ReportForm } from "@/components/forms/report-form";

export const metadata = { title: "Report a problem" };
export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const user = await requireUser();
  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("profiles")
    .select("phone")
    .eq("id", user.id)
    .maybeSingle();
  const phone = (data as { phone: string | null } | null)?.phone ?? null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--muted-text)]">
          Report a problem
        </p>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">
          Three short steps and it is on the map
        </h1>
        <p className="mt-1 text-base text-[var(--muted-text)]">
          Take a photo, check the details, show the place. You can edit everything before you send.
        </p>
      </div>
      <ReportForm hasPhone={Boolean(phone)} />
    </div>
  );
}
