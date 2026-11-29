import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-2xl 2xl:max-w-3xl space-y-4 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-40 bg-felt-light/60" />
      <Skeleton className="h-4 w-64 bg-felt-light/30" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-3 rounded-xl bg-felt-dark/60 p-4 ring-1 ring-brass/20">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full bg-felt-light/50" />
            <Skeleton className="h-6 w-48 bg-felt-light/40" />
          </div>
          <Skeleton className="h-16 w-full bg-felt-light/30" />
          <Skeleton className="h-4 w-2/3 bg-felt-light/20" />
        </div>
      ))}
    </div>
  );
}
