"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/services/api-client";
import { SEVERITIES, SEVERITY_LABELS, STATUS_LABELS } from "@/lib/constants";
import type { Severity, Status } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError, Label, Select, Textarea } from "@/components/ui/input";

export function AdminControls({
  complaintId,
  currentStatus,
  allowedStatuses,
  currentSeverity,
  currentPriority,
}: {
  complaintId: string;
  currentStatus: Status;
  allowedStatuses: Status[];
  currentSeverity: Severity | null;
  currentPriority: number;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string>(allowedStatuses[0] ?? "");
  const [remarks, setRemarks] = useState("");
  const [severity, setSeverity] = useState<string>(currentSeverity ?? "");
  const [priority, setPriority] = useState<string>(String(currentPriority));
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitStatus(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!status) {
      setError("This report has no allowed next status.");
      return;
    }
    setBusy(true);
    try {
      await api.patch(`/api/admin/complaints/${complaintId}/status`, {
        status,
        remarks: remarks.trim() || undefined,
      });
      setMessage("Status updated. The reporter was notified.");
      setRemarks("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not change the status.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPriority(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const numeric = Number(priority);
      await api.patch(`/api/admin/complaints/${complaintId}/priority`, {
        severity: severity || undefined,
        priority_score: Number.isFinite(numeric) ? Math.round(numeric) : undefined,
        remarks: "Admin override",
      });
      setMessage("Priority updated and marked as Admin verified.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "Could not update priority.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admin actions</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form onSubmit={submitStatus} className="flex flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
            Change status (current: {STATUS_LABELS[currentStatus]})
          </p>
          {allowedStatuses.length === 0 ? (
            <p className="text-xs text-[var(--muted-text)]">No further status change is allowed.</p>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="next-status">Next status</Label>
                <Select id="next-status" value={status} onChange={(event) => setStatus(event.target.value)}>
                  {allowedStatuses.map((value) => (
                    <option key={value} value={value}>
                      {STATUS_LABELS[value]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="remarks">Remarks (optional)</Label>
                <Textarea
                  id="remarks"
                  value={remarks}
                  maxLength={1000}
                  onChange={(event) => setRemarks(event.target.value)}
                  placeholder="What did you check?"
                />
              </div>
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Saving…" : "Update status"}
              </Button>
            </>
          )}
        </form>

        <form onSubmit={submitPriority} className="flex flex-col gap-3 border-t border-[var(--pale-mist)] pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
            Severity and priority override
          </p>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="admin-severity">Severity</Label>
            <Select id="admin-severity" value={severity} onChange={(event) => setSeverity(event.target.value)}>
              <option value="">Not rated</option>
              {SEVERITIES.map((value) => (
                <option key={value} value={value}>
                  {SEVERITY_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="admin-priority">Priority score (0–100)</Label>
            <input
              id="admin-priority"
              type="number"
              min={0}
              max={100}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
              className="h-11 w-full rounded-full border border-[var(--pale-mist)] bg-white px-4 text-sm"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" disabled={busy}>
            {busy ? "Saving…" : "Save as Admin verified"}
          </Button>
        </form>

        {error ? <FieldError>{error}</FieldError> : null}
        {message ? (
          <p role="status" className="text-xs font-medium text-[var(--success)]">
            {message}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
