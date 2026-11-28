"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { Countdown } from "@/components/countdown";
import type { InviteStatus } from "@/server/ladder/play";
import { cancelInviteAction } from "../../actions";
import { bigPrimary, bigSecondary, GameOn } from "../../shared";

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
    return (
      <div className="flex flex-col gap-4" role="status" aria-live="polite">
        <p className="text-2xl font-bold">
          {s.state === "finished"
            ? `This game with ${s.partnerName} is already done.`
            : s.state === "expired"
              ? `Time's up — ${s.partnerName} didn't confirm.`
              : "This invite was cancelled or declined."}
        </p>
        <Link
          href={s.table ? `/play?table=${encodeURIComponent(s.table)}` : "/play"}
          className={bigPrimary}
        >
          Start again
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="text-center text-xl">
        Show this to <strong className="text-brass">{s.partnerName}</strong>
      </p>
      {qr}
      <p className="text-center text-cream/80">
        Expires in{" "}
        <Countdown
          expiresAt={s.expiresAt}
          serverNow={s.serverNow}
          onExpire={() => void query.refetch()}
          className="text-3xl"
        />
      </p>
      <p className="sr-only" aria-live="polite">
        Waiting for {s.partnerName} to scan and confirm.
      </p>
      <form action={cancelInviteAction} className="w-full">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className={bigSecondary}>
          Cancel
        </button>
      </form>
    </div>
  );
}
