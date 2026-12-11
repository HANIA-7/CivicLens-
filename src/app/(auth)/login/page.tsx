import Link from "next/link";
import { LoginForm } from "@/components/forms/login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="hero-gradient min-h-screen px-5 py-16">
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center">
        <div className="glass-panel rounded-[1.5rem] p-6 sm:p-8">
          <Link href="/" className="font-heading text-sm font-semibold text-white/80 hover:text-white">
            ← CivicLens
          </Link>
          <h1 className="mt-4 font-heading text-3xl font-bold text-white">Welcome back</h1>
          <p className="mt-2 text-sm text-white/75">
            Sign in to report an issue and follow its progress.
          </p>

          {params.reason === "configuration" ? (
            <p className="mt-4 rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-xs text-white">
              Sign in is unavailable: the server is missing its Supabase settings.
            </p>
          ) : null}

          <div className="mt-6">
            <LoginForm redirectTo={params.next ?? "/dashboard"} />
          </div>

          <p className="mt-6 text-sm text-white/80">
            New here?{" "}
            <Link href="/register" className="font-semibold text-white underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
