"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { profileUpdateSchema } from "@/validators/auth";
import type { z } from "zod";
import { api, ApiClientError } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";

type FormValues = z.infer<typeof profileUpdateSchema>;

export function ProfileForm({ fullName }: { fullName: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: { full_name: fullName },
  });

  async function onSubmit(values: FormValues) {
    setError(null);
    setMessage(null);
    try {
      await api.patch("/api/profile", values);
      setMessage("Saved.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not save your name.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" autoComplete="name" {...register("full_name")} />
        <FieldError>{errors.full_name?.message}</FieldError>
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
        {isSubmitting ? "Saving…" : "Save name"}
      </Button>
    </form>
  );
}
