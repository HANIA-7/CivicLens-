import Link from "next/link";
import { redirect } from "next/navigation";
import { ChartNoAxesColumn, Eye, LayoutDashboard, ListChecks, Map } from "lucide-react";
import { getSessionUser } from "@/server/guards";

const LINKS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/complaints", label: "Reports", icon: ListChecks },
  { href: "/admin/map", label: "Map", icon: Map },
  { href: "/admin/analytics", label: "Analytics", icon: ChartNoAxesColumn },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect("/dashboard?denied=admin");

  return (
    <div className="flex min-h-screen flex-col bg-[var(--off-white)] lg:flex-row">
      <aside className="bg-[var(--navy)] px-4 py-4 lg:min-h-screen lg:w-60 lg:shrink-0 lg:py-6">
        <Link href="/admin" className="flex items-center gap-2 font-heading font-bold text-white">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15">
            <Eye className="h-4 w-4" aria-hidden />
          </span>
          CivicLens
        </Link>
        <p className="mt-1 text-xs text-white/60">Admin console</p>

        <nav aria-label="Admin" className="mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white"
            >
              <link.icon className="h-4 w-4" aria-hidden />
              {link.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-white/60 hover:bg-white/10 hover:text-white"
          >
            Back to citizen view
          </Link>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
