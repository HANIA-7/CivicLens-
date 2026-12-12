import Link from "next/link";
import { Eye } from "lucide-react";
import { RegisterForm } from "@/components/forms/register-form";
import { BiggerTextToggle } from "@/components/layout/bigger-text-toggle";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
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
          <h1 className="font-heading text-3xl font-bold">Create your account</h1>
          <p className="mt-2 text-base text-[var(--muted-text)]">
            One account is all you need to report problems and track them.
          </p>

          <div className="mt-6">
            <RegisterForm />
          </div>

          <p className="mt-6 text-base text-[var(--muted-text)]">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[var(--navy)] underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
