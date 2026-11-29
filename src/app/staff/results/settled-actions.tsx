"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { Field, FormError, RadioGroup } from "@/components/felt";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { staffAdjustAction, staffVoidSettledAction, type StaffFormState } from "./actions";

const initial: StaffFormState = { error: null };

/** What the Adjust form needs, from the current row. Player A is the challenger. */
export type AdjustSeed = {
  matchId: string;
  challengerId: string;
  opponentId: string;
  challengerName: string;
  opponentName: string;
  challengerWon: boolean;
  challengerFrames: number;
  opponentFrames: number;
  rules: "epa" | "international";
  playedOn: string;
  today: string;
};

const SCORE = "h-14 text-center font-display text-2xl font-bold tabular-nums md:text-2xl";
const btn = "h-11 w-full justify-center whitespace-nowrap md:h-9";
const danger =
  "border-destructive/60 text-destructive hover:bg-destructive/15 hover:text-destructive";

function AdjustDialog({ seed, voided = false }: { seed: AdjustSeed; voided?: boolean }) {
  const [state, action, pending] = useActionState(staffAdjustAction, initial);
  const [open, setOpen] = useState(false);
  const v = state.values ?? {};

  return (
    <Dialog open={open} onOpenChange={(next) => (pending ? undefined : setOpen(next))}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className={btn}>
          Adjust
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border border-brass/40 bg-felt-dark sm:max-w-md">
        {/* key: remount with the echoed values after an error so nothing typed is lost. */}
        <form key={JSON.stringify(v)} action={action} className="grid gap-4">
          <input type="hidden" name="matchId" value={seed.matchId} />
          <input type="hidden" name="playerAId" value={seed.challengerId} />
          <input type="hidden" name="opponentId" value={seed.opponentId} />
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold tracking-wide text-brass">
              Adjust result
            </DialogTitle>
            <DialogDescription className="text-cream/80">
              {seed.challengerName} vs {seed.opponentName}. The players can&apos;t be changed.{" "}
              {voided
                ? "This puts the result back as confirmed and applies it to the current ladder."
                : "The ladder is recalculated as if this had been the result."}
            </DialogDescription>
          </DialogHeader>

          <RadioGroup
            legend="Who won?"
            name="winner"
            defaultValue={v.winner || (seed.challengerWon ? "me" : "opponent")}
            options={[
              { value: "me", label: seed.challengerName },
              { value: "opponent", label: seed.opponentName },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={`${seed.challengerName} frames`}
              name="myFrames"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              step={1}
              required
              defaultValue={v.myFrames || String(seed.challengerFrames)}
              className={SCORE}
            />
            <Field
              label={`${seed.opponentName} frames`}
              name="opponentFrames"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              step={1}
              required
              defaultValue={v.opponentFrames || String(seed.opponentFrames)}
              className={SCORE}
            />
          </div>
          <RadioGroup
            legend="Rules"
            name="rules"
            defaultValue={v.rules || seed.rules}
            options={[
              { value: "epa", label: "EPA" },
              { value: "international", label: "International" },
            ]}
          />
          <Field
            label="Date played"
            name="playedOn"
            type="date"
            max={seed.today}
            required
            defaultValue={v.playedOn || seed.playedOn}
          />
          {state.error && <FormError>{state.error}</FormError>}
          <DialogFooter className="border-brass/20 bg-felt/60">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 aria-hidden className="animate-spin" />}
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VoidSettled({ seed }: { seed: AdjustSeed }) {
  const [state, action, pending] = useActionState(staffVoidSettledAction, initial);
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" variant="outline" className={cn(btn, danger)}>
          Void
        </Button>
      }
      title="Void this result?"
      description={`${seed.challengerName} vs ${seed.opponentName}. The ladder is updated: anyone this result moved goes back. This can't be undone from this screen.`}
      action={action}
      fields={{ matchId: seed.matchId }}
      confirmLabel="Yes, void"
      pendingLabel="Voiding…"
      pending={pending}
      error={state.error}
      destructive
    />
  );
}

/**
 * Adjust and Void for a confirmed/conceded row. Only the most recent settled result can be
 * changed; older rows show the controls disabled with the reason once.
 */
/** Adjust and Void for a settled row; a void row gets Adjust only (never blocked). */
export function SettledActions({
  seed,
  block,
  voided = false,
}: {
  seed: AdjustSeed;
  block: string | null;
  voided?: boolean;
}) {
  if (voided) {
    return (
      <div className="flex w-full flex-col gap-2 md:w-40">
        <AdjustDialog seed={seed} voided />
      </div>
    );
  }
  if (block) {
    return (
      <div className="flex w-full flex-col gap-2 md:w-40">
        <Button size="sm" variant="outline" disabled className={btn}>
          Adjust
        </Button>
        <Button size="sm" variant="outline" disabled className={cn(btn, danger)}>
          Void
        </Button>
        <p className="text-xs whitespace-normal text-muted-foreground">{block}</p>
      </div>
    );
  }
  return (
    <div className="flex w-full flex-col gap-2 md:w-40">
      <AdjustDialog seed={seed} />
      <VoidSettled seed={seed} />
    </div>
  );
}
