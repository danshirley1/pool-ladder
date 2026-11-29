"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Route-level error boundary. Shows a friendly message only; never the error details. */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center px-4 py-16 text-center">
      <p aria-hidden className="mb-4 text-6xl">
        🎱
      </p>
      <h1 className="font-display text-3xl font-bold tracking-wide text-brass">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        That didn&apos;t go in. Try again in a moment.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2">
        <Button size="lg" onClick={reset}>
          Try again
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/board">Back to the board</Link>
        </Button>
      </div>
    </div>
  );
}
