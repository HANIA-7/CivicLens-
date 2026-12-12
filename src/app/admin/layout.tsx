import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/guards";
import { SiteHeader } from "@/components/layout/site-header";
import { BottomNav } from "@/components/layout/bottom-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard?denied=admin");

  return (
    <div className="flex min-h-screen flex-col bg-[var(--page)]">
      <SiteHeader isAdmin />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 md:pb-10">
        {children}
      </main>
      <BottomNav isAdmin />
    </div>
  );
}
