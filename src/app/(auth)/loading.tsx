import { Skeleton } from "@/components/ui/badge";

export default function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[20px] border border-[var(--border-strong)] bg-white p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-3 h-5 w-56" />
        <div className="mt-6 flex flex-col gap-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
