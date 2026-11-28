"use client";

import { useActionState, useState } from "react";
import { FormError } from "@/components/felt";
import type { MatchView } from "@/server/ladder/matches";
import { confirmMatch, disputeMatch, type MatchActionState } from "./actions";

const initial: MatchActionState = { error: null };

function Summary({ m }: { m: MatchView }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold">
        <span className={m.iWon ? "text-brass" : "text-cream"}>{m.result}</span>{" "}
        <span className="tabular-nums">{m.score}</span>{" "}
        <span className="font-normal text-cream/80">vs</span> {m.opponentName}
      </p>
      <p className="text-sm text-cream/70">
        Played {m.playedOn}
        {m.deadline ? ` · ${m.deadline}` : ` · ${m.statusLabel}`}
      </p>
    </div>
  );
}

/** A result my opponent reported: confirm, or dispute after a second tap. */
function RespondCard({ m }: { m: MatchView }) {
  const [confirmState, confirmAction, confirming] = useActionState(confirmMatch, initial);
  const [disputeState, disputeAction, disputing] = useActionState(disputeMatch, initial);
  const [askDispute, setAskDispute] = useState(false);
  const busy = confirming || disputing;
  const error = confirmState.error ?? disputeState.error;

  return (
    <li className="space-y-3 rounded-md border border-brass/40 bg-felt-dark/60 p-3">
      <Summary m={m} />
      {error && <FormError>{error}</FormError>}
      {askDispute ? (
        <div className="space-y-2">
          <p className="text-sm">
            Dispute this result? Staff will look at it, and nobody moves until they decide.
          </p>
          <div className="flex gap-2">
            <form action={disputeAction} className="flex-1">
              <input type="hidden" name="matchId" value={m.matchId} />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-md bg-red-800 px-3 py-2 font-semibold text-cream hover:bg-red-700 disabled:opacity-60"
              >
                {disputing ? "Disputing…" : "Yes, dispute"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => setAskDispute(false)}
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
            <input type="hidden" name="matchId" value={m.matchId} />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-brass px-3 py-2 font-semibold text-felt-dark hover:bg-brass-dark disabled:opacity-60"
            >
              {confirming ? "Confirming…" : "Confirm"}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setAskDispute(true)}
            disabled={busy}
            className="flex-1 rounded-md border border-brass/60 px-3 py-2 text-brass hover:bg-felt-light"
          >
            Dispute
          </button>
        </div>
      )}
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
  empty: string;
  count: number;
  children: React.ReactNode;
}) {
  const id = title.toLowerCase().replace(/\s+/g, "-");
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="text-lg font-semibold text-brass">
        {title} {count > 0 && <span className="text-sm text-cream/70">({count})</span>}
      </h2>
      {count === 0 ? <p className="text-sm text-cream/60">{empty}</p> : children}
    </section>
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
    <div className="space-y-6">
      <Section title="Waiting for you" empty="Nothing to confirm." count={waitingForYou.length}>
        <ul className="space-y-3">
          {waitingForYou.map((m) => (
            <RespondCard key={m.matchId} m={m} />
          ))}
        </ul>
      </Section>

      <Section
        title="Waiting for them"
        empty="No results waiting on your opponents."
        count={waitingForThem.length}
      >
        <ul className="space-y-2">
          {waitingForThem.map((m) => (
            <li key={m.matchId} className="rounded-md border border-cream/15 p-3">
              <Summary m={m} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Recent" empty="No results yet." count={recent.length}>
        <ul className="space-y-2">
          {recent.map((m) => (
            <li key={m.matchId} className="rounded-md border border-cream/10 p-3">
              <Summary m={m} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
