import { Skeleton } from "@/components/ui/skeleton";

/** Play flow: title, a short line, then big partner rows. */
export default function Loading() {
  return (
    <div role="status" className="mx-auto w-full max-w-md space-y-4 px-4 py-6">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-10 w-56 bg-felt-light/60" />
      <Skeleton className="h-16 w-full rounded-xl bg-felt-dark/70" />
      <Skeleton className="h-4 w-4/5 bg-felt-light/30" />
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex min-h-16 items-center gap-3 rounded-xl bg-felt-dark/60 px-3 ring-1 ring-brass/20"
        >
          <Skeleton className="size-11 rounded-full bg-felt-light/50" />
          <Skeleton className="h-5 flex-1 bg-felt-light/40" />
        </div>
      ))}
    </div>
  );
}
