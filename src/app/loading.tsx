import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-xl px-4 py-6">
      <span className="sr-only">Loading…</span>
      <div className="mb-6 flex items-center gap-3 text-brass">
        <Loader2 aria-hidden className="size-6 animate-spin" />
        <Skeleton className="h-8 w-48 bg-felt-light/60" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full bg-felt-light/40" />
        ))}
      </div>
    </div>
  );
}
