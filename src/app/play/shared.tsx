import { Ban, Clock, Info, PartyPopper } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Full-width, 56px-tall button classes for the play flow. */
export const bigButton = "h-14 w-full rounded-xl text-lg";

/** Phone-first play screen: optional table badge, display-font title. A div: layout owns <main>. */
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
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 text-cream">
      <div>
        {table && (
          <Badge className="mb-2 h-7 bg-brass/20 px-3 text-sm font-semibold text-brass">
            Table {table}
          </Badge>
        )}
        <h1 className="font-display text-4xl leading-tight font-bold tracking-wide text-brass">
          {title}
        </h1>
      </div>
      {children}
    </div>
  );
}

const ICONS = {
  expired: Clock,
  blocked: Ban,
  info: Info,
} as const;

/** Friendly dead-end (expired, cancelled, wrong person...): icon, message, one clear next action. */
export function PlayMessage({
  title,
  body,
  action,
  icon = "info",
}: {
  title: string;
  body: string;
  action?: { href: string; label: string };
  icon?: keyof typeof ICONS;
}) {
  const Icon = ICONS[icon];
  return (
    <PlayScreen title={title}>
      <Card className="items-center gap-4 border border-brass/30 bg-felt-dark/70 px-5 py-6 text-center ring-0">
        <span className="flex size-14 items-center justify-center rounded-full bg-brass/15 text-brass">
          <Icon aria-hidden className="size-7" />
        </span>
        <p role="status" className="text-lg text-cream/90">
          {body}
        </p>
        <Button asChild size="lg" className={bigButton}>
          <Link href={action?.href ?? "/board"}>{action?.label ?? "Back to the board"}</Link>
        </Button>
      </Card>
      {action && (
        <Link
          href="/board"
          className="self-center rounded-md text-sm text-brass underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Back to the board
        </Link>
      )}
    </PlayScreen>
  );
}

function Player({ p, me }: { p: { name: string; rank: number | null }; me?: boolean }) {
  return (
    <div
      className={cn(
        "flex-1 rounded-xl border p-3 text-center",
        me ? "border-brass/60 bg-brass/10" : "border-brass/30 bg-felt-dark/60",
      )}
    >
      <p className="font-display text-lg font-bold text-brass tabular-nums">
        {p.rank ? `#${p.rank}` : "Not ranked"}
      </p>
      <p className="text-xl font-bold break-words">{p.name}</p>
    </div>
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
  return (
    <div className="flex flex-col gap-5" role="status" aria-live="polite">
      <Card className="items-center gap-4 border border-brass/50 bg-felt-dark/70 px-4 py-6 ring-0">
        <span className="flex size-14 items-center justify-center rounded-full bg-brass text-felt-dark">
          <PartyPopper aria-hidden className="size-7" />
        </span>
        <p className="font-display text-5xl font-bold tracking-wide text-brass motion-safe:animate-pulse">
          Game on!
        </p>
        <div className="flex w-full items-stretch gap-3">
          <Player p={me} me />
          <span className="self-center font-display text-lg font-bold text-brass">vs</span>
          <Player p={them} />
        </div>
        {table && (
          <Badge className="h-7 bg-brass/20 px-3 text-sm font-semibold text-brass">
            Table {table}
          </Badge>
        )}
        <p className="text-center text-cream/85">
          It&apos;s on the ladder as a challenge. Play your game, then report the result.
        </p>
      </Card>
      <Button asChild size="lg" className={bigButton}>
        <Link href={`/report?opponent=${encodeURIComponent(otherPlayerId)}`}>
          Report the result
        </Link>
      </Button>
      <Button asChild size="lg" variant="outline" className={bigButton}>
        <Link href="/matches">See my challenges</Link>
      </Button>
    </div>
  );
}
