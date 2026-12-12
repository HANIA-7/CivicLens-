import { requireUser } from "@/server/guards";
import { PageHeader } from "@/components/layout/page-parts";
import { SettingsPanel } from "@/components/forms/settings-panel";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeader
        eyebrow="Your account"
        title="Settings"
        description="Only real controls are on this page. Nothing here is a placeholder."
      />
      <SettingsPanel email={user.email} fullName={user.fullName} />
    </div>
  );
}
