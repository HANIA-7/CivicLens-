import { ReportForm } from "@/components/forms/report-form";

export const metadata = { title: "Report an issue" };

export default function ReportPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Report an issue</h1>
        <p className="mt-1 text-sm text-[var(--muted-text)]">
          A photo, a short description and the exact spot are enough. Fields marked with * are
          required.
        </p>
      </div>
      <ReportForm />
    </div>
  );
}
