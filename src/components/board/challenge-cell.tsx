"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useActionState, useEffect, useState } from "react";
import { issueChallengeAction, type ChallengeState } from "@/app/challenges/actions";
import { confirmWindowText } from "@/lib/ladder/copy";
import { LADDER_RULES } from "@/lib/ladder/rules";
import type { BoardViewRow } from "./view-model";

const initial: ChallengeState = { error: null, sent: false };
const WINDOW = confirmWindowText(LADDER_RULES.challengeResponseDays);

/** "Challenge" with a one-tap confirm, or "Challenge open" if one already exists. */
export function ChallengeCell({ r }: { r: BoardViewRow }) {
  const queryClient = useQueryClient();
  const [state, action, pending] = useActionState(issueChallengeAction, initial);
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    if (state.sent) void queryClient.invalidateQueries({ queryKey: ["board"] });
  }, [state.sent, queryClient]);

  if (r.challengeOpen || state.sent) {
    return (
      <span role={state.sent ? "status" : undefined} className="text-xs text-brass">
        {state.sent ? `Challenge sent to ${r.displayName}` : "Challenge open"}
      </span>
    );
  }
  if (!r.challengeable) return null;

  if (!ask) {
    return (
      <button
        type="button"
        onClick={() => setAsk(true)}
        className="rounded border border-brass/70 px-2 py-0.5 text-xs font-semibold text-brass hover:bg-felt-light"
      >
        Challenge
      </button>
    );
  }

  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="opponentId" value={r.playerId} />
      <p className="text-xs">
        Challenge {r.displayName}? They&apos;ll have {WINDOW} to play.
      </p>
      <div className="flex gap-1">
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-brass px-2 py-0.5 text-xs font-semibold text-felt-dark hover:bg-brass-dark disabled:opacity-60"
        >
          {pending ? "Sending…" : "Yes, challenge"}
        </button>
        <button
          type="button"
          onClick={() => setAsk(false)}
          disabled={pending}
          className="rounded border border-cream/30 px-2 py-0.5 text-xs hover:bg-felt-light"
        >
          Cancel
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-xs text-red-200">
          {state.error}
        </p>
      )}
    </form>
  );
}
