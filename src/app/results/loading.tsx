import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-2xl 2xl:max-w-3xl px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-40 bg-felt-light/60" />
      <Skeleton className="mt-2 mb-4 h-4 w-64 bg-felt-light/30" />
      <div className="mb-4 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-20 rounded-full bg-felt-light/40" />
        ))}
      </div>
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-felt-dark/50 p-4 ring-1 ring-cream/10">
            <Skeleton className="h-5 w-2/3 bg-felt-light/40" />
            <Skeleton className="h-4 w-1/2 bg-felt-light/30" />
          </div>
        ))}
      </div>
    </div>
  );
}
