import Link from "next/link";
import type { ReactNode } from "react";

/** Big, finger-friendly action link/button styles for the play flow. */
export const bigPrimary =
  "flex min-h-14 w-full items-center justify-center rounded-xl bg-brass px-5 py-3 text-lg font-bold text-felt-dark hover:bg-brass-dark focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:opacity-60";
export const bigSecondary =
  "flex min-h-14 w-full items-center justify-center rounded-xl border-2 border-brass/70 px-5 py-3 text-lg font-semibold text-brass hover:bg-felt-light focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:opacity-60";

/** Full-height felt screen tuned for phones in the play flow. */
export function PlayScreen({
  title,
  table,
  children,
}: {
  title: string;
  table?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="felt min-h-screen bg-felt text-cream">
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div>
          {table && (
            <p className="mb-1 inline-block rounded-full bg-brass/20 px-3 py-1 text-sm font-semibold text-brass">
              Table {table}
            </p>
          )}
          <h1 className="text-3xl leading-tight font-bold text-brass">{title}</h1>
        </div>
        {children}
      </main>
    </div>
  );
}

/** Friendly dead-end (expired, cancelled, wrong person...). */
export function PlayMessage({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
}) {
  return (
    <PlayScreen title={title}>
      <p role="status" className="text-lg text-cream/90">
        {body}
      </p>
      {action && (
        <Link href={action.href} className={bigPrimary}>
          {action.label}
        </Link>
      )}
      <Link href="/" className={bigSecondary}>
        Back to the board
      </Link>
    </PlayScreen>
  );
}

/** The "game is set" screen, for both players. */
export function GameOn({
  me,
  them,
  table,
  otherPlayerId,
}: {
  me: { name: string; rank: number | null };
  them: { name: string; rank: number | null };
  table: string | null;
  otherPlayerId: string;
}) {
  const who = (p: { name: string; rank: number | null }) => (
    <div className="flex-1 rounded-xl border border-brass/40 bg-felt-dark/60 p-3 text-center">
      <p className="text-sm text-cream/70">{p.rank ? `#${p.rank}` : "Not ranked"}</p>
      <p className="text-xl font-bold break-words">{p.name}</p>
    </div>
  );
  return (
    <div className="flex flex-col gap-5" role="status" aria-live="polite">
      <p className="text-center text-5xl font-black tracking-wide text-brass motion-safe:animate-pulse">
        Game on!
      </p>
      <div className="flex items-stretch gap-3">
        {who(me)}
        <span className="self-center text-lg font-bold text-brass">vs</span>
        {who(them)}
      </div>
      {table && <p className="text-center text-lg">Table {table}</p>}
      <p className="text-center text-cream/85">
        It&apos;s on the ladder as a challenge. Play your game, then report the result.
      </p>
      <Link href={`/report?opponent=${encodeURIComponent(otherPlayerId)}`} className={bigPrimary}>
        Report the result
      </Link>
      <Link href="/challenges" className={bigSecondary}>
        See my challenges
      </Link>
    </div>
  );
}
