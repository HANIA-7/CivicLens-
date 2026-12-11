import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/guards";
import { SiteHeader } from "@/components/layout/site-header";

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col bg-[var(--off-white)]">
      <SiteHeader isAdmin={user.role === "admin"} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
