"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/components/felt";
import type { QueueRow } from "@/server/ladder/queue";
import { staffConfirmAction, staffVoidAction, type StaffFormState } from "./actions";

const initial: StaffFormState = { error: null };

function QueueCard({ r }: { r: QueueRow }) {
  const [confirmState, confirmAction, confirming] = useActionState(staffConfirmAction, initial);
  const [voidState, voidAction, voiding] = useActionState(staffVoidAction, initial);
  const [askVoid, setAskVoid] = useState(false);
  const busy = confirming || voiding;
  const error = confirmState.error ?? voidState.error;

  return (
    <li className="space-y-3 rounded-md border border-brass/40 bg-felt-dark/60 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold">
          <span className="text-brass">{r.winnerName}</span>{" "}
          <span className="tabular-nums">{r.score}</span> {r.loserName}
        </p>
        <span
          className={`rounded-full border px-2 py-0.5 text-xs ${
            r.status === "disputed"
              ? "border-red-300/60 bg-red-950/50 text-red-100"
              : "border-cream/40 bg-cream/10"
          }`}
        >
          {r.statusLabel}
        </span>
      </div>
      <p className="text-sm text-cream/70">
        Played {r.playedOn} · reported {r.reportedOn}
        {r.deadline ? ` · ${r.deadline}` : ""}
      </p>
      {r.status === "pending" && r.deadline && r.deadline !== "overdue" && (
        <p className="text-xs text-cream/70">
          The opponent hasn&apos;t answered yet ({r.deadline}). Confirming now settles it for them.
        </p>
      )}
      {error && <FormError>{error}</FormError>}
      {askVoid ? (
        <div className="space-y-2">
          <p className="text-sm">Void this result? Nobody moves and it can&apos;t be undone.</p>
          <div className="flex gap-2">
            <form action={voidAction} className="flex-1">
              <input type="hidden" name="matchId" value={r.matchId} />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-md bg-red-800 px-3 py-2 font-semibold text-cream hover:bg-red-700 disabled:opacity-60"
              >
                {voiding ? "Voiding…" : "Yes, void"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => setAskVoid(false)}
              disabled={busy}
              className="flex-1 rounded-md border border-brass/60 px-3 py-2 text-brass hover:bg-felt-light"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <form action={confirmAction} className="flex-1">
            <input type="hidden" name="matchId" value={r.matchId} />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-brass px-3 py-2 font-semibold text-felt-dark hover:bg-brass-dark disabled:opacity-60"
            >
              {confirming
                ? "Confirming…"
                : r.status === "pending" && r.deadline !== "overdue"
                  ? "Confirm now"
                  : "Confirm"}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setAskVoid(true)}
            disabled={busy}
            className="flex-1 rounded-md border border-brass/60 px-3 py-2 text-brass hover:bg-felt-light"
          >
            Void
          </button>
        </div>
      )}
    </li>
  );
}

export function QueueList({ rows }: { rows: QueueRow[] }) {
  if (rows.length === 0) return <p className="text-sm text-cream/70">Nothing waiting. 🎱</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <QueueCard key={r.matchId} r={r} />
      ))}
    </ul>
  );
}
