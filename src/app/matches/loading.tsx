import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-xl 2xl:max-w-2xl space-y-8 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-48 bg-felt-light/60" />
      {[2, 1, 2].map((cards, s) => (
        <div key={s} className="space-y-3 rounded-xl border border-brass/30 bg-felt-dark/70 p-4">
          <Skeleton className="h-6 w-40 bg-felt-light/50" />
          {Array.from({ length: cards }, (_, i) => (
            <div
              key={i}
              className="space-y-3 rounded-xl border border-cream/10 bg-felt-dark/40 p-4"
            >
              <Skeleton className="h-6 w-3/4 bg-felt-light/40" />
              <Skeleton className="h-4 w-1/2 bg-felt-light/30" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
