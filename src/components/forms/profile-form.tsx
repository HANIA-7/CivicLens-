"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileUpdateSchema } from "@/validators/auth";
import { phoneLastFour } from "@/validators/phone";
import type { z } from "zod";
import { api, ApiClientError } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";

type FormValues = z.infer<typeof profileUpdateSchema>;

export function ProfileForm({
  fullName,
  phone,
}: {
  fullName: string;
  phone: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      full_name: fullName,
      // The field shows the ten digits after the fixed +91 prefix.
      phone: phone ? phone.slice(3) : "",
    },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    setMessage(null);
    try {
      const patch: { full_name: string; phone?: string } = { full_name: values.full_name };
      const digits = (values.phone ?? "").replace(/[^0-9]/g, "");
      if (digits.length > 0) patch.phone = `+91${digits}`;
      await api.patch("/api/profile", patch);
      setMessage("Saved.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not save your profile.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" autoComplete="name" {...register("full_name")} />
        <FieldError>{errors.full_name?.message}</FieldError>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Mobile number</Label>
        <div className="flex items-stretch gap-2">
          <span
            aria-hidden
            className="grid shrink-0 place-items-center rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--soft-fill)] px-4 font-semibold text-[var(--sidebar)]"
          >
            +91
          </span>
          <Input
            id="phone"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="98765 43210"
            {...register("phone")}
          />
        </div>
        <p className="text-xs text-[var(--muted-on-white)]">
          Shared only with CivicLens administrators. Not verified by OTP.
        </p>
        <FieldError>{errors.phone?.message}</FieldError>
        {phone ? (
          <p className="text-xs text-[var(--muted-on-white)]">
            On file: +91 ••••••{phoneLastFour(phone)}.
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--critical)]">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-xs font-medium text-[var(--success)]">
          {message}
        </p>
      ) : null}
      <Button type="submit" size="sm" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
