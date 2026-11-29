"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import type { MatchView } from "@/server/ladder/matches";
import { confirmMatch, disputeMatch, type MatchActionState } from "./actions";

const initial: MatchActionState = { error: null };

function Summary({ m }: { m: MatchView }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span
        className={cn(
          "mt-0.5 rounded-md px-2 py-1 text-xs font-bold tracking-wide uppercase",
          m.iWon ? "bg-brass text-felt-dark" : "bg-muted text-muted-foreground",
        )}
      >
        {m.result}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-2xl leading-none font-bold tabular-nums">
            {m.score}
          </span>
          <span className="text-muted-foreground">vs</span>
          <span className="font-semibold">{m.opponentName}</span>
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Played {m.playedOn}</span>
          <Badge variant="outline" className="border-brass/40 text-cream/80">
            {m.deadline ?? m.statusLabel}
          </Badge>
        </p>
      </div>
    </div>
  );
}

/** A result my opponent reported: confirm, or dispute after confirming in a dialog. */
function RespondCard({ m }: { m: MatchView }) {
  const [confirmState, confirmAction, confirming] = useActionState(confirmMatch, initial);
  const [disputeState, disputeAction, disputing] = useActionState(disputeMatch, initial);
  const [askDispute, setAskDispute] = useState(false);
  const busy = confirming || disputing;

  return (
    <li>
      <Card className="gap-3 border border-brass/40 bg-felt-dark/70 px-4 ring-0">
        <Summary m={m} />
        {confirmState.error && <FormError>{confirmState.error}</FormError>}
        <div className="flex gap-2">
          <form action={confirmAction} className="flex-1">
            <input type="hidden" name="matchId" value={m.matchId} />
            <Button type="submit" size="lg" disabled={busy} className="w-full">
              {confirming ? "Confirming…" : "Confirm"}
            </Button>
          </form>
          <ConfirmDialog
            open={askDispute}
            onOpenChange={setAskDispute}
            trigger={
              <Button
                size="lg"
                variant="outline"
                disabled={busy}
                className="flex-1 border-destructive/60 text-destructive hover:bg-destructive/15 hover:text-destructive"
              >
                Dispute
              </Button>
            }
            title="Dispute this result?"
            description="Staff will look at it, and nobody moves until they decide."
            action={disputeAction}
            fields={{ matchId: m.matchId }}
            confirmLabel="Yes, dispute"
            pendingLabel="Disputing…"
            pending={disputing}
            error={disputeState.error}
            destructive
          />
        </div>
      </Card>
    </li>
  );
}

function Section({
  title,
  empty,
  children,
  count,
}: {
  title: string;
  empty: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  const id = title.toLowerCase().replace(/\s+/g, "-");
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2
        id={id}
        className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass"
      >
        {title}
        {count > 0 && (
          <Badge variant="secondary" className="font-sans">
            {count}
          </Badge>
        )}
      </h2>
      {count === 0 ? empty : children}
    </section>
  );
}

function QuietEmpty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function MatchCard({ m }: { m: MatchView }) {
  return (
    <li>
      <Card className="border border-cream/10 bg-felt-dark/40 px-4 ring-0" size="sm">
        <Summary m={m} />
      </Card>
    </li>
  );
}

export function MatchList({
  waitingForYou,
  waitingForThem,
  recent,
}: {
  waitingForYou: MatchView[];
  waitingForThem: MatchView[];
  recent: MatchView[];
}) {
  return (
    <div className="space-y-8">
      <Section
        title="Waiting for you"
        count={waitingForYou.length}
        empty={
          <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
            <EmptyDescription className="text-cream/80">
              Nothing waiting. Go and play someone.
            </EmptyDescription>
            <EmptyContent>
              <Button asChild>
                <Link href="/play">Play</Link>
              </Button>
            </EmptyContent>
          </Empty>
        }
      >
        <ul className="space-y-3">
          {waitingForYou.map((m) => (
            <RespondCard key={m.matchId} m={m} />
          ))}
        </ul>
      </Section>

      <Section
        title="Waiting for them"
        empty={<QuietEmpty>No results waiting on your opponents.</QuietEmpty>}
        count={waitingForThem.length}
      >
        <ul className="space-y-2">
          {waitingForThem.map((m) => (
            <MatchCard key={m.matchId} m={m} />
          ))}
        </ul>
      </Section>

      <Section title="Done" empty={<QuietEmpty>No results yet.</QuietEmpty>} count={recent.length}>
        <ul className="space-y-2">
          {recent.map((m) => (
            <MatchCard key={m.matchId} m={m} />
          ))}
        </ul>
      </Section>
    </div>
  );
}
