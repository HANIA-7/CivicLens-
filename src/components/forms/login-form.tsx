"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/validators/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });
      if (error) {
        setServerError(
          /invalid login/i.test(error.message)
            ? "Email or password is not correct."
            : error.message,
        );
        return;
      }
      const safeRedirect = redirectTo.startsWith("/") ? redirectTo : "/dashboard";
      router.push(safeRedirect);
      router.refresh();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not sign in.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email" className="text-white/90">
          Email
        </Label>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
        <FieldError>{errors.email?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password" className="text-white/90">
          Password
        </Label>
        <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
        <FieldError>{errors.password?.message}</FieldError>
      </div>

      {serverError ? (
        <p role="alert" className="rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-xs text-white">
          {serverError}
        </p>
      ) : null}

      <Button type="submit" variant="onDark" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
