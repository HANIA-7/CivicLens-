"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/validators/auth";
import { getSupabaseBrowserClient, siteOrigin } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";

export function RegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterInput) {
    setServerError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error, data } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: { full_name: values.full_name },
          emailRedirectTo: `${siteOrigin()}/login`,
        },
      });

      if (error) {
        setServerError(
          /already registered|exists/i.test(error.message)
            ? "An account with this email already exists. Try signing in."
            : error.message,
        );
        return;
      }

      if (!data.session) {
        setNeedsConfirmation(true);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Could not create the account.");
    }
  }

  if (needsConfirmation) {
    return (
      <div className="rounded-xl border border-white/30 bg-white/10 px-4 py-4 text-sm text-white">
        <p className="font-semibold">Check your email</p>
        <p className="mt-1 text-white/80">
          Confirm your address, then sign in. If email confirmation is turned off, you can sign in
          now.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="full_name" className="text-white/90">
          Full name
        </Label>
        <Input id="full_name" autoComplete="name" {...register("full_name")} />
        <FieldError>{errors.full_name?.message}</FieldError>
      </div>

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
        <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        <FieldError>{errors.password?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm_password" className="text-white/90">
          Confirm password
        </Label>
        <Input
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          {...register("confirm_password")}
        />
        <FieldError>{errors.confirm_password?.message}</FieldError>
      </div>

      {serverError ? (
        <p role="alert" className="rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-xs text-white">
          {serverError}
        </p>
      ) : null}

      <Button type="submit" variant="onDark" disabled={isSubmitting}>
        {isSubmitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
