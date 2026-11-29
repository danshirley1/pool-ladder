import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center px-4 py-16 text-center">
      <svg viewBox="0 0 100 100" aria-hidden className="mb-4 size-24 drop-shadow-lg">
        <circle cx="50" cy="50" r="48" className="fill-black" />
        <circle cx="50" cy="50" r="22" className="fill-cream" />
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          className="fill-black"
          fontFamily="sans-serif"
        >
          404
        </text>
      </svg>
      <h1 className="font-display text-3xl font-bold tracking-wide text-brass">
        Scratch! Page not found
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        That page has gone in the pocket. Head back to the board.
      </p>
      <Button asChild size="lg" className="mt-6 w-full">
        <Link href="/board">Back to the board</Link>
      </Button>
    </div>
  );
}
