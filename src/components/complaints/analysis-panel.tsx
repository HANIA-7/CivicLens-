"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import type { AiAnalysis, DuplicateCandidate } from "@/types";
import { api, ApiClientError } from "@/services/api-client";
import { CATEGORY_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SeverityBadge } from "@/components/common/status-badge";

export function AnalysisPanel({
  complaintId,
  initialAnalysis,
  canOpenOthers,
}: {
  complaintId: string;
  initialAnalysis: AiAnalysis | null;
  canOpenOthers: boolean;
}) {
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(initialAnalysis);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const result = await api.post<{ analysis: AiAnalysis }>("/api/ai/analyze", { complaintId }, 32_000);
      setAnalysis(result.analysis);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "AI analysis unavailable. Please try again.",
      );
    } finally {
      setRunning(false);
    }
  }, [complaintId]);

  // Start the analysis automatically when the report has no successful analysis yet.
  useEffect(() => {
    if (initialAnalysis) return;
    const timer = window.setTimeout(() => void run(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latest = analysis;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--slate-blue)]" aria-hidden />
          AI suggestion
        </CardTitle>
        <span className="rounded-full border border-[var(--pale-mist)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-text)]">
          Not verified
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {running ? (
          <p className="flex items-center gap-2 text-[var(--muted-text)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Analysing the photo…
          </p>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-[var(--severity-medium)]/40 bg-[var(--severity-medium)]/5 px-3 py-2">
            <p className="text-xs font-medium text-[var(--severity-medium)]">AI analysis unavailable</p>
            <p className="mt-1 text-xs text-[var(--muted-text)]">{error}</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => void run()}>
              Retry
            </Button>
          </div>
        ) : null}

        {!running && !latest && !error ? (
          <p className="text-[var(--muted-text)]">No analysis yet.</p>
        ) : null}

        {latest?.analysis_status === "failed" ? (
          <p className="text-xs text-[var(--muted-text)]">
            The last attempt failed. {latest.error_message ?? ""}
          </p>
        ) : null}

        {latest && latest.analysis_status === "completed" ? (
          <div className="flex flex-col gap-3">
            <p className="text-base font-medium text-[var(--navy)]">{latest.summary}</p>
            <dl className="grid gap-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted-text)]">Suggested category</dt>
                <dd className="font-medium">
                  {latest.predicted_category ? CATEGORY_LABELS[latest.predicted_category] : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted-text)]">Suggested severity</dt>
                <dd>
                  <SeverityBadge severity={latest.suggested_severity} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--muted-text)]">Confidence</dt>
                <dd className="font-medium">
                  {latest.confidence_score !== null
                    ? `${Math.round((latest.confidence_score ?? 0) * 100)}%`
                    : "—"}
                </dd>
              </div>
            </dl>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Visible evidence
              </p>
              <p className="mt-1 text-sm text-[var(--body-text)]">{latest.evidence_description}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Why this severity
              </p>
              <p className="mt-1 text-sm text-[var(--body-text)]">{latest.severity_reason}</p>
            </div>
            {latest.verify_notes?.check_on_site &&
            Array.isArray(latest.verify_notes.check_on_site) &&
            latest.verify_notes.check_on_site.length > 0 ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                  Check on site
                </p>
                <ul className="mt-1 list-disc pl-5 text-sm text-[var(--body-text)]">
                  {(latest.verify_notes.check_on_site as string[]).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[10px] text-[var(--muted-text)]">
              Model: {latest.ai_model ?? "unknown"} · This is a suggestion only. An admin verifies
              every decision.
            </p>
          </div>
        ) : null}

        {!running ? (
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => void run()}>
            Run analysis again
          </Button>
        ) : null}

        <DuplicatePanel complaintId={complaintId} canOpenOthers={canOpenOthers} />
      </CardContent>
    </Card>
  );
}

function DuplicatePanel({
  complaintId,
  canOpenOthers,
}: {
  complaintId: string;
  canOpenOthers: boolean;
}) {
  const [items, setItems] = useState<DuplicateCandidate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<DuplicateCandidate[]>(`/api/complaints/${complaintId}/duplicates`)
      .then((result) => {
        if (!cancelled) setItems(result);
      })
      .catch(() => {
        if (!cancelled) setError("The duplicate check could not run. The report is saved.");
      });
    return () => {
      cancelled = true;
    };
  }, [complaintId]);

  return (
    <div className="mt-2 border-t border-[var(--pale-mist)] pt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
        Possible duplicates
      </p>
      {error ? <p className="mt-1 text-xs text-[var(--muted-text)]">{error}</p> : null}
      {items === null && !error ? <p className="mt-1 text-xs text-[var(--muted-text)]">Checking…</p> : null}
      {items && items.length === 0 ? (
        <p className="mt-1 text-xs text-[var(--muted-text)]">
          No similar nearby report was found in the last 60 days.
        </p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.similar_complaint_id} className="rounded-xl border border-[var(--pale-mist)] bg-white px-3 py-2">
              <p className="text-sm font-medium text-[var(--navy)]">{item.title}</p>
              <p className="text-xs text-[var(--muted-text)]">
                {item.match_reason} · score {(item.similarity_score * 100).toFixed(0)}%
              </p>
              {canOpenOthers ? (
                <Link href={`/complaints/${item.similar_complaint_id}`} className="text-xs font-medium text-[var(--slate-blue)] hover:underline">
                  Open that report
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-[10px] text-[var(--muted-text)]">
        Reports are never merged automatically.
      </p>
    </div>
  );
}
