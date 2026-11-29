"use client";

import { useQuery } from "@tanstack/react-query";
import { Ban, CircleCheck, Clock, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Countdown } from "@/components/countdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PROVISIONAL } from "@/lib/provisional";
import type { InviteStatus } from "@/server/ladder/play";
import { cancelInviteAction } from "../../actions";
import { bigButton, GameOn } from "../../shared";

const TERMINAL = new Set(["confirmed", "finished", "expired", "cancelled"]);

export function InviteLive({
  token,
  initial,
  qr,
}: {
  token: string;
  initial: InviteStatus;
  qr: ReactNode;
}) {
  const query = useQuery({
    queryKey: ["play-status", token],
    queryFn: async (): Promise<InviteStatus> => {
      const res = await fetch(`/api/play/status?token=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("status");
      return res.json();
    },
    initialData: initial,
    refetchInterval: (q) => (q.state.data && TERMINAL.has(q.state.data.state) ? false : 2000),
    refetchIntervalInBackground: true,
  });
  const s = query.data;

  if (s.state === "confirmed") {
    return (
      <GameOn
        me={{ name: s.inviterName, rank: s.inviterRank }}
        them={{ name: s.partnerName, rank: s.partnerRank }}
        table={s.table}
        otherPlayerId={s.otherPlayerId}
      />
    );
  }

  if (s.state === "expired" || s.state === "cancelled" || s.state === "finished") {
    const Icon = s.state === "finished" ? CircleCheck : s.state === "expired" ? Clock : Ban;
    return (
      <Card
        className="items-center gap-4 border border-brass/30 bg-felt-dark/70 px-5 py-6 text-center ring-0"
        role="status"
        aria-live="polite"
      >
        <span className="flex size-14 items-center justify-center rounded-full bg-brass/15 text-brass">
          <Icon aria-hidden className="size-7" />
        </span>
        <p className="text-2xl font-bold">
          {s.state === "finished"
            ? `This game with ${s.partnerName} is already done.`
            : s.state === "expired"
              ? `Time's up — ${s.partnerName} didn't confirm.`
              : "This invite was cancelled or declined."}
        </p>
        <Button asChild size="lg" className={bigButton}>
          <Link href={s.table ? `/play?table=${encodeURIComponent(s.table)}` : "/play"}>
            Start again
          </Link>
        </Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <Badge
        variant="outline"
        className="h-8 gap-2 border-brass/50 px-3 text-sm whitespace-normal text-cream"
      >
        <span aria-hidden className="size-2 rounded-full bg-brass motion-safe:animate-pulse" />
        Waiting for {s.partnerName}
      </Badge>
      <p className="text-center text-xl">
        Show this to <strong className="text-brass">{s.partnerName}</strong>
      </p>
      {/* Cream card, high contrast; the QR keeps its quiet zone and fits narrow screens. */}
      <Card className="w-full max-w-[280px] bg-[#fffdf5] p-2 ring-4 ring-brass/60">{qr}</Card>
      <div className="w-full max-w-[280px] text-center">
        <p className="text-sm text-muted-foreground">Expires in</p>
        <Countdown
          expiresAt={s.expiresAt}
          serverNow={s.serverNow}
          totalMs={PROVISIONAL.playInvite.ttlMs}
          onExpire={() => void query.refetch()}
          className="block text-6xl leading-none"
        />
      </div>
      <p className="sr-only" aria-live="polite">
        Waiting for {s.partnerName} to scan and confirm.
      </p>
      <form action={cancelInviteAction} className="w-full">
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg" variant="outline" className={bigButton}>
          <X aria-hidden />
          Cancel
        </Button>
      </form>
    </div>
  );
}
