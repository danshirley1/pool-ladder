"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import {
  FeltSection,
  FormError,
  SECTION_ITEM,
  SECTION_ITEM_ACTION,
  SectionEmpty,
} from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
      <Card className={SECTION_ITEM_ACTION}>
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

/** One section box; the heading id is derived from the title. */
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
    <FeltSection id={id} title={title} count={count}>
      {count === 0 ? empty : children}
    </FeltSection>
  );
}

function MatchCard({ m }: { m: MatchView }) {
  return (
    <li>
      <Card className={SECTION_ITEM} size="sm">
        <Summary m={m} />
      </Card>
    </li>
  );
}

export function WaitingForYouSection({ waitingForYou }: { waitingForYou: MatchView[] }) {
  return (
    <Section
      title="Waiting for you"
      count={waitingForYou.length}
      empty={
        <SectionEmpty
          action={
            <Button asChild>
              <Link href="/play">Play</Link>
            </Button>
          }
        >
          Nothing waiting. Go and play someone.
        </SectionEmpty>
      }
    >
      <ul className="space-y-3">
        {waitingForYou.map((m) => (
          <RespondCard key={m.matchId} m={m} />
        ))}
      </ul>
    </Section>
  );
}

export function WaitingForThemSection({ waitingForThem }: { waitingForThem: MatchView[] }) {
  return (
    <Section
      title="Waiting for them"
      empty={<SectionEmpty>No results waiting on your opponents.</SectionEmpty>}
      count={waitingForThem.length}
    >
      <ul className="space-y-2">
        {waitingForThem.map((m) => (
          <MatchCard key={m.matchId} m={m} />
        ))}
      </ul>
    </Section>
  );
}

export function DoneSection({ recent }: { recent: MatchView[] }) {
  return (
    <Section
      title="Done"
      empty={<SectionEmpty>No results yet.</SectionEmpty>}
      count={recent.length}
    >
      <ul className="space-y-2">
        {recent.map((m) => (
          <MatchCard key={m.matchId} m={m} />
        ))}
      </ul>
    </Section>
  );
}
