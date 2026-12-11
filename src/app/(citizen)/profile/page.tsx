import { requireUser } from "@/server/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm } from "@/components/forms/profile-form";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Your profile</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          Only your name can be changed here. Your role is managed by CivicLens admins.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account details</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ProfileForm fullName={user.fullName} />
          <dl className="grid gap-3 border-t border-[var(--pale-mist)] pt-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--muted-text)]">Email</dt>
              <dd className="font-medium text-[var(--navy)]">{user.email ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--muted-text)]">Role</dt>
              <dd className="font-medium capitalize text-[var(--navy)]">{user.role}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
