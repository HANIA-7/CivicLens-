import Link from "next/link";
import { Eye } from "lucide-react";
import { LoginForm } from "@/components/forms/login-form";
import { BiggerTextToggle } from "@/components/layout/bigger-text-toggle";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="min-h-screen bg-[var(--page)] px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-heading text-lg font-bold text-[var(--navy)]"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--navy)] text-white">
              <Eye className="h-5 w-5" aria-hidden />
            </span>
            CivicLens
          </Link>
          <BiggerTextToggle />
        </div>

        <div className="rounded-[20px] border border-[var(--border-strong)] bg-white p-6 sm:p-8">
          <h1 className="font-heading text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-base text-[var(--muted-text)]">
            Sign in to report a problem and follow its progress.
          </p>

          {params.reason === "configuration" ? (
            <p className="mt-4 rounded-2xl border border-[#E9C98B] bg-[#FDF0D5] px-4 py-3 text-sm font-medium text-[var(--status-fixing)]">
              Sign in is unavailable: the server is missing its Supabase settings.
            </p>
          ) : null}

          <div className="mt-6">
            <LoginForm redirectTo={params.next ?? "/dashboard"} />
          </div>

          <p className="mt-6 text-base text-[var(--muted-text)]">
            New here?{" "}
            <Link href="/register" className="font-semibold text-[var(--navy)] underline underline-offset-4">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
