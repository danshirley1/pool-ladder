import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-2xl 2xl:max-w-4xl space-y-3 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-32 bg-felt-light/60" />
      <Skeleton className="h-4 w-80 max-w-full bg-felt-light/30" />
      <Skeleton className="h-11 w-full bg-felt-dark/70" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="space-y-2 rounded-xl bg-felt-dark/50 p-4 ring-1 ring-cream/10">
          <div className="flex justify-between gap-3">
            <Skeleton className="h-5 w-1/2 bg-felt-light/40" />
            <Skeleton className="h-5 w-20 rounded-full bg-felt-light/30" />
          </div>
          <Skeleton className="h-4 w-1/3 bg-felt-light/30" />
        </div>
      ))}
    </div>
  );
}
