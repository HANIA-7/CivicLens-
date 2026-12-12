import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/guards";
import { AppShell } from "@/components/layout/app-shell";

export default async function CitizenLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={{ id: user.id, fullName: user.fullName, email: user.email, role: user.role }}>
      {children}
    </AppShell>
  );
}
