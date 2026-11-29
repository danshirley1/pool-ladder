import { Skeleton } from "@/components/ui/skeleton";

/** Board-shaped skeleton (also the fallback for routes without their own loading state). */
export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-xl 2xl:max-w-2xl px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="mb-5 h-9 w-64 bg-felt-light/60" />
      <div className="overflow-hidden rounded-xl bg-felt-dark/70 ring-1 ring-brass/30">
        <Skeleton className="m-3 h-3 w-56 bg-felt-light/40" />
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-t border-cream/10 px-3 py-3">
            <Skeleton className="size-8 rounded-full bg-felt-light/50" />
            <Skeleton className="h-4 flex-1 bg-felt-light/40" />
            <Skeleton className="h-8 w-20 bg-felt-light/30" />
          </div>
        ))}
      </div>
    </div>
  );
}
