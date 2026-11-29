import { Skeleton } from "@/components/ui/skeleton";

/** Staff pages: title plus a few card-shaped rows. */
export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-xl 2xl:max-w-2xl space-y-3 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="mb-3 h-9 w-40 bg-felt-light/60" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-xl bg-felt-dark/60 p-4 ring-1 ring-brass/20"
        >
          <Skeleton className="size-12 rounded-full bg-felt-light/50" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-1/2 bg-felt-light/40" />
            <Skeleton className="h-4 w-3/4 bg-felt-light/30" />
          </div>
        </div>
      ))}
    </div>
  );
}
