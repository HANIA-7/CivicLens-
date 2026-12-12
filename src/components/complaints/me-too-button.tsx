"use client";

import { useState } from "react";
import { Check, HandHeart, Loader2 } from "lucide-react";
import type { SupportState } from "@/types";
import { api, ApiClientError } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** "Me too" with an optimistic count, a pending state and a clear error. */
export function MeTooButton({
  complaintId,
  initialCount,
  initialSupported,
  size = "sm",
  className,
}: {
  complaintId: string;
  initialCount: number;
  initialSupported: boolean;
  size?: "sm" | "default";
  className?: string;
}) {
  const [state, setState] = useState<SupportState>({
    supporters: initialCount,
    supported: initialSupported,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const method = state.supported ? "DELETE" : "POST";
    try {
      const result = await api.request<SupportState>(`/api/complaints/${complaintId}/support`, {
        method,
      });
      setState(result);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Could not save your Me too. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Button
        type="button"
        size={size}
        variant={state.supported ? "secondary" : "outline"}
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={state.supported}
      >
        {busy ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : state.supported ? (
          <Check aria-hidden />
        ) : (
          <HandHeart aria-hidden />
        )}
        {state.supported ? "You said me too" : "Me too"}
        <span className="tabular-nums opacity-80">({state.supporters})</span>
      </Button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--status-urgent)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
