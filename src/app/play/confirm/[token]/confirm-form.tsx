"use client";

import { Check, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { Countdown } from "@/components/countdown";
import { FormError } from "@/components/felt";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PROVISIONAL } from "@/lib/provisional";
import { confirmInviteAction, declineInviteAction, type PlayState } from "../../actions";
import { initials } from "../../initials";
import { bigButton } from "../../shared";

const initial: PlayState = { error: null };

export function ConfirmForm({
  token,
  inviterName,
  expiresAt,
  serverNow,
}: {
  token: string;
  inviterName: string;
  expiresAt: number;
  serverNow: number;
}) {
  const [state, action, pending] = useActionState(confirmInviteAction, initial);
  return (
    <div className="flex flex-col gap-4">
      <Card className="items-center gap-4 border border-brass/40 bg-felt-dark/70 px-5 py-6 text-center ring-0">
        <Avatar size="lg" className="size-16">
          <AvatarFallback className="bg-brass font-display text-2xl font-bold text-felt-dark">
            {initials(inviterName)}
          </AvatarFallback>
        </Avatar>
        <p className="text-2xl leading-snug">
          <strong className="text-brass">{inviterName}</strong> wants to play you.
        </p>
        <div className="w-full max-w-[240px]">
          <p className="text-sm text-muted-foreground">Expires in</p>
          <Countdown
            expiresAt={expiresAt}
            serverNow={serverNow}
            totalMs={PROVISIONAL.playInvite.ttlMs}
            className="block text-5xl leading-none"
          />
        </div>
      </Card>
      {state.error && <FormError>{state.error}</FormError>}
      <form action={action}>
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg" disabled={pending} className={bigButton}>
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          {pending ? "Confirming…" : "Confirm — game on"}
        </Button>
      </form>
      <form action={declineInviteAction}>
        <input type="hidden" name="token" value={token} />
        <Button type="submit" size="lg" variant="outline" disabled={pending} className={bigButton}>
          Decline
        </Button>
      </form>
    </div>
  );
}
