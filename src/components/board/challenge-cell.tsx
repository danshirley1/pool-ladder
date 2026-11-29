"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { issueChallengeAction, type ChallengeState } from "@/app/challenges/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { playWindowText } from "@/lib/ladder/copy";
import { LADDER_RULES } from "@/lib/ladder/rules";
import { ConfirmDialog } from "./confirm-dialog";
import type { BoardViewRow } from "./view-model";

const initial: ChallengeState = { error: null, sent: false };
const WINDOW = playWindowText(LADDER_RULES.challengeResponseDays);

/** "Challenge" with a confirm dialog, or "Challenge open" if one already exists. */
export function ChallengeCell({ r }: { r: BoardViewRow }) {
  const queryClient = useQueryClient();
  const [state, action, pending] = useActionState(issueChallengeAction, initial);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!state.sent) return;
    setOpen(false);
    toast.success(`Challenge sent to ${r.displayName}`);
    void queryClient.invalidateQueries({ queryKey: ["board"] });
  }, [state.sent, queryClient, r.displayName]);

  if (r.challengeOpen || state.sent) {
    return (
      <Badge
        role={state.sent ? "status" : undefined}
        variant="outline"
        className="border-brass/50 text-brass"
      >
        {state.sent ? "Challenge sent" : "Challenge open"}
      </Badge>
    );
  }
  if (!r.challengeable) return null;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline">
          Challenge
        </Button>
      }
      title={`Challenge ${r.displayName}?`}
      description={`They'll have ${WINDOW} to play.`}
      action={action}
      fields={{ opponentId: r.playerId }}
      confirmLabel="Yes, challenge"
      pendingLabel="Sending…"
      pending={pending}
      error={state.error}
    />
  );
}
