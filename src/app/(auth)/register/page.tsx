import Link from "next/link";
import { RegisterForm } from "@/components/forms/register-form";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <main className="hero-gradient min-h-screen px-5 py-16">
      <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center">
        <div className="glass-panel rounded-[1.5rem] p-6 sm:p-8">
          <Link href="/" className="font-heading text-sm font-semibold text-white/80 hover:text-white">
            ← CivicLens
          </Link>
          <h1 className="mt-4 font-heading text-3xl font-bold text-white">Create your account</h1>
          <p className="mt-2 text-sm text-white/75">
            One account is all you need to report issues and track them.
          </p>

          <div className="mt-6">
            <RegisterForm />
          </div>

          <p className="mt-6 text-sm text-white/80">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-white underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
