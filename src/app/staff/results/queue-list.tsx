"use client";

import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import type { QueueRow } from "@/server/ladder/queue";
import { staffConfirmAction, staffVoidAction, type StaffFormState } from "./actions";

const initial: StaffFormState = { error: null };

function QueueCard({ r }: { r: QueueRow }) {
  const [confirmState, confirmAction, confirming] = useActionState(staffConfirmAction, initial);
  const [voidState, voidAction, voiding] = useActionState(staffVoidAction, initial);
  const [askVoid, setAskVoid] = useState(false);
  const busy = confirming || voiding;
  const disputed = r.status === "disputed";

  return (
    <li>
      <Card
        className={cn(
          "gap-3 border bg-felt-dark/70 px-4 ring-0",
          disputed ? "border-destructive/50" : "border-brass/40",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="flex flex-wrap items-baseline gap-x-2 font-semibold">
            <span className="text-brass">{r.winnerName}</span>
            <span className="font-display text-2xl leading-none font-bold tabular-nums">
              {r.score}
            </span>
            <span>{r.loserName}</span>
          </p>
          <Badge
            variant="outline"
            className={
              disputed
                ? "border-destructive/60 bg-destructive/15 text-destructive"
                : "border-cream/40 bg-cream/10 text-cream"
            }
          >
            {r.statusLabel}
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Played {r.playedOn} · reported {r.reportedOn}
          {r.deadline ? ` · ${r.deadline}` : ""}
        </p>
        {r.status === "pending" && r.deadline && r.deadline !== "overdue" && (
          <p className="text-xs text-muted-foreground">
            The opponent hasn&apos;t answered yet ({r.deadline}). Confirming now settles it for
            them.
          </p>
        )}
        {confirmState.error && <FormError>{confirmState.error}</FormError>}
        <div className="flex gap-2">
          <form action={confirmAction} className="flex-1">
            <input type="hidden" name="matchId" value={r.matchId} />
            <Button type="submit" size="lg" disabled={busy} className="w-full">
              {confirming
                ? "Confirming…"
                : r.status === "pending" && r.deadline !== "overdue"
                  ? "Confirm now"
                  : "Confirm"}
            </Button>
          </form>
          <ConfirmDialog
            open={askVoid}
            onOpenChange={setAskVoid}
            trigger={
              <Button
                size="lg"
                variant="outline"
                disabled={busy}
                className="flex-1 border-destructive/60 text-destructive hover:bg-destructive/15 hover:text-destructive"
              >
                Void
              </Button>
            }
            title="Void this result?"
            description="Nobody moves and it can't be undone."
            action={voidAction}
            fields={{ matchId: r.matchId }}
            confirmLabel="Yes, void"
            pendingLabel="Voiding…"
            pending={voiding}
            error={voidState.error}
            destructive
          />
        </div>
      </Card>
    </li>
  );
}

export function QueueList({ rows }: { rows: QueueRow[] }) {
  if (rows.length === 0) {
    return (
      <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
        <EmptyDescription className="text-cream/80">Nothing waiting. 🎱</EmptyDescription>
      </Empty>
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <QueueCard key={r.matchId} r={r} />
      ))}
    </ul>
  );
}
