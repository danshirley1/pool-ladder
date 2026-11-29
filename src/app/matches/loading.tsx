import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-xl 2xl:max-w-2xl space-y-8 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-48 bg-felt-light/60" />
      {[2, 1, 2].map((cards, s) => (
        <div key={s} className="space-y-2">
          <Skeleton className="h-6 w-40 bg-felt-light/50" />
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="space-y-3 rounded-xl bg-felt-dark/60 p-4 ring-1 ring-brass/20">
              <Skeleton className="h-6 w-3/4 bg-felt-light/40" />
              <Skeleton className="h-4 w-1/2 bg-felt-light/30" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
