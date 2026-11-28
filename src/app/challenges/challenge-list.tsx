"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError } from "@/components/felt";
import type { ChallengeInbox, ChallengeView } from "@/server/ladder/challenges-view";
import { withdrawChallengeAction, type WithdrawState } from "./actions";

const initial: WithdrawState = { error: null };

function Countdown({ c }: { c: ChallengeView }) {
  if (!c.countdown) return null;
  return (
    <span className={c.countdown === "overdue" ? "text-red-200" : "text-cream/80"}>
      Play by: {c.countdown}
    </span>
  );
}

function WithdrawCard({ c }: { c: ChallengeView }) {
  const [state, action, pending] = useActionState(withdrawChallengeAction, initial);
  const [ask, setAsk] = useState(false);
  return (
    <li className="space-y-2 rounded-md border border-brass/40 bg-felt-dark/60 p-3">
      <p className="font-semibold">
        You challenged <span className="text-brass">{c.otherName}</span>
      </p>
      <p className="text-sm text-cream/70">
        Issued {c.issuedOn} · <Countdown c={c} />
      </p>
      {state.error && <FormError>{state.error}</FormError>}
      {ask ? (
        <div className="flex gap-2">
          <form action={action} className="flex-1">
            <input type="hidden" name="challengeId" value={c.challengeId} />
            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-md bg-red-800 px-3 py-2 font-semibold text-cream hover:bg-red-700 disabled:opacity-60"
            >
              {pending ? "Withdrawing…" : `Yes, withdraw`}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setAsk(false)}
            disabled={pending}
            className="flex-1 rounded-md border border-brass/60 px-3 py-2 text-brass hover:bg-felt-light"
          >
            Keep it
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsk(true)}
          className="rounded-md border border-brass/60 px-3 py-1.5 text-sm text-brass hover:bg-felt-light"
        >
          Withdraw
        </button>
      )}
    </li>
  );
}

function Section({
  title,
  empty,
  count,
  children,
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

export function ChallengeList({ youChallenged, challengedYou, recent }: ChallengeInbox) {
  return (
    <div className="space-y-6">
      <Section
        title="Challenged you"
        empty="Nobody has challenged you."
        count={challengedYou.length}
      >
        <ul className="space-y-3">
          {challengedYou.map((c) => (
            <li
              key={c.challengeId}
              className="space-y-2 rounded-md border border-brass/40 bg-felt-dark/60 p-3"
            >
              <p className="font-semibold">
                <span className="text-brass">{c.otherName}</span> challenged you
              </p>
              <p className="text-sm text-cream/70">
                Issued {c.issuedOn} · <Countdown c={c} />
              </p>
              <Link
                href={`/report?opponent=${encodeURIComponent(c.otherId)}`}
                className="inline-block rounded-md bg-brass px-3 py-1.5 text-sm font-semibold text-felt-dark hover:bg-brass-dark"
              >
                Report result
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="You challenged"
        empty="No open challenges. Challenge someone from the board."
        count={youChallenged.length}
      >
        <ul className="space-y-3">
          {youChallenged.map((c) => (
            <WithdrawCard key={c.challengeId} c={c} />
          ))}
        </ul>
      </Section>

      <Section title="Recent" empty="No past challenges yet." count={recent.length}>
        <ul className="space-y-2">
          {recent.map((c) => (
            <li key={c.challengeId} className="rounded-md border border-cream/10 p-3 text-sm">
              {c.iChallenged ? "You challenged " : ""}
              <span className="font-medium">{c.otherName}</span>
              {c.iChallenged ? "" : " challenged you"} · {c.issuedOn} ·{" "}
              <span className="text-cream/70">{c.statusLabel}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
