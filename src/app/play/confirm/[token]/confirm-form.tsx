"use client";

import { useActionState } from "react";
import { Countdown } from "@/components/countdown";
import { FormError } from "@/components/felt";
import { confirmInviteAction, declineInviteAction, type PlayState } from "../../actions";
import { bigPrimary, bigSecondary } from "../../shared";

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
    <div className="flex flex-col gap-5">
      <p className="text-2xl leading-snug">
        <strong className="text-brass">{inviterName}</strong> wants to play you.
      </p>
      <p className="text-cream/80">
        Expires in <Countdown expiresAt={expiresAt} serverNow={serverNow} className="text-3xl" />
      </p>
      {state.error && <FormError>{state.error}</FormError>}
      <form action={action}>
        <input type="hidden" name="token" value={token} />
        <button type="submit" disabled={pending} className={bigPrimary}>
          {pending ? "Confirming…" : "Confirm — game on"}
        </button>
      </form>
      <form action={declineInviteAction}>
        <input type="hidden" name="token" value={token} />
        <button type="submit" disabled={pending} className={bigSecondary}>
          Decline
        </button>
      </form>
    </div>
  );
}
