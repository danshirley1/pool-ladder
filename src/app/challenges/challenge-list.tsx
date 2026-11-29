"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import type { ChallengeView } from "@/server/ladder/challenges-view";
import { withdrawChallengeAction, type WithdrawState } from "./actions";

const initial: WithdrawState = { error: null };

function Countdown({ c }: { c: ChallengeView }) {
  if (!c.countdown) return null;
  const overdue = c.countdown === "overdue";
  return (
    <Badge
      variant="outline"
      className={cn(
        overdue
          ? "border-destructive/60 bg-destructive/15 text-destructive"
          : "border-brass/40 text-cream/80",
      )}
    >
      Play by: {c.countdown}
    </Badge>
  );
}

function Meta({ c }: { c: ChallengeView }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>Issued {c.issuedOn}</span>
      <Countdown c={c} />
    </p>
  );
}

const openCard = "gap-3 border border-brass/40 bg-felt-dark/70 px-4 ring-0";

function WithdrawCard({ c }: { c: ChallengeView }) {
  const [state, action, pending] = useActionState(withdrawChallengeAction, initial);
  const [ask, setAsk] = useState(false);
  return (
    <li>
      <Card className={openCard}>
        <p className="font-semibold">
          You challenged <span className="text-brass">{c.otherName}</span>
        </p>
        <Meta c={c} />
        <div>
          <ConfirmDialog
            open={ask}
            onOpenChange={setAsk}
            trigger={
              <Button
                variant="outline"
                className="border-destructive/60 text-destructive hover:bg-destructive/15 hover:text-destructive"
              >
                Withdraw
              </Button>
            }
            title={`Withdraw your challenge to ${c.otherName}?`}
            description="They'll no longer need to play you for this one."
            action={action}
            fields={{ challengeId: c.challengeId }}
            confirmLabel="Yes, withdraw"
            pendingLabel="Withdrawing…"
            cancelLabel="Keep it"
            pending={pending}
            error={state.error}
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
  count,
  children,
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

export function ChallengedYouSection({ challengedYou }: { challengedYou: ChallengeView[] }) {
  return (
    <Section
      title="Challenged you"
      empty={<QuietEmpty>Nobody has challenged you.</QuietEmpty>}
      count={challengedYou.length}
    >
      <ul className="space-y-3">
        {challengedYou.map((c) => (
          <li key={c.challengeId}>
            <Card className={openCard}>
              <p className="font-semibold">
                <span className="text-brass">{c.otherName}</span> challenged you
              </p>
              <Meta c={c} />
              <div>
                <Button asChild>
                  <Link href={`/report?opponent=${encodeURIComponent(c.otherId)}`}>
                    Report result
                  </Link>
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function YouChallengedSection({ youChallenged }: { youChallenged: ChallengeView[] }) {
  return (
    <Section
      title="You challenged"
      empty={
        <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
          <EmptyDescription className="text-cream/80">
            No open challenges. Challenge someone from the board.
          </EmptyDescription>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href="/board">Go to the board</Link>
            </Button>
          </EmptyContent>
        </Empty>
      }
      count={youChallenged.length}
    >
      <ul className="space-y-3">
        {youChallenged.map((c) => (
          <WithdrawCard key={c.challengeId} c={c} />
        ))}
      </ul>
    </Section>
  );
}

export function RecentChallengesSection({ recent }: { recent: ChallengeView[] }) {
  return (
    <Section
      title="Recent"
      empty={<QuietEmpty>No past challenges yet.</QuietEmpty>}
      count={recent.length}
    >
      <ul className="space-y-2">
        {recent.map((c) => (
          <li key={c.challengeId}>
            <Card size="sm" className="border border-cream/10 bg-felt-dark/40 px-4 ring-0">
              <p>
                {c.iChallenged ? "You challenged " : ""}
                <span className="font-medium">{c.otherName}</span>
                {c.iChallenged ? "" : " challenged you"}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                <span>{c.issuedOn}</span>
                <Badge variant="outline" className="border-cream/20 text-cream/70">
                  {c.statusLabel}
                </Badge>
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
