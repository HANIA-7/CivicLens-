import { Skeleton } from "@/components/ui/badge";

export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <Skeleton className="h-8 w-56" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
