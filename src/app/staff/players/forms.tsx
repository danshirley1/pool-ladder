"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/board/confirm-dialog";
import { Field, FormError, FormStatus, SubmitButton } from "@/components/felt";
import { Button } from "@/components/ui/button";
import {
  addPlayerAction,
  toggleActiveAction,
  type AddPlayerState,
  type ToggleState,
} from "./actions";

const addInitial: AddPlayerState = { error: null, added: null };

export function AddPlayerForm() {
  const [state, action, pending] = useActionState(addPlayerAction, addInitial);

  useEffect(() => {
    if (state.added) toast.success(`${state.added} added to the ladder`);
  }, [state.added]);

  return (
    // key: clear the input after a successful add.
    <form key={state.added ?? "form"} action={action} className="space-y-3">
      <Field
        label="Name on the ladder"
        name="displayName"
        type="text"
        required
        maxLength={60}
        hint="For players who don't use the app. They join at the bottom; staff enter their results."
      />
      {state.error && <FormError>{state.error}</FormError>}
      {state.added && (
        <FormStatus title="Player added">{state.added} is at the bottom of the ladder.</FormStatus>
      )}
      <SubmitButton pending={pending} pendingText="Adding…">
        Add player
      </SubmitButton>
    </form>
  );
}

const toggleInitial: ToggleState = { error: null };

/** "Mark inactive" asks first (it hides the player from the board); "Mark active" is one tap. */
export function ToggleActive({
  playerId,
  name,
  active,
}: {
  playerId: string;
  name: string;
  active: boolean;
}) {
  const [state, action, pending] = useActionState(toggleActiveAction, toggleInitial);
  const [ask, setAsk] = useState(false);
  const fields = { playerId, active: active ? "false" : "true" };

  if (active) {
    return (
      <ConfirmDialog
        open={ask}
        onOpenChange={setAsk}
        trigger={
          <Button
            size="sm"
            variant="outline"
            aria-label={`Mark inactive: ${name}`}
            className="h-11 border-destructive/60 md:h-9 text-destructive hover:bg-destructive/15 hover:text-destructive"
          >
            Mark inactive
          </Button>
        }
        title={`Mark ${name} inactive?`}
        description="They keep their place but are hidden from the board and can't be challenged. You can mark them active again later."
        action={action}
        fields={fields}
        confirmLabel="Mark inactive"
        pendingLabel="Saving…"
        pending={pending}
        error={state.error}
        destructive
      />
    );
  }

  return (
    <form action={action} className="inline-flex flex-wrap items-center gap-2">
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="active" value="true" />
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={`Mark active: ${name}`}
        className="h-11 md:h-9"
      >
        {pending ? "…" : "Mark active"}
      </Button>
      {state.error && (
        <span role="alert" className="text-xs text-destructive">
          {state.error}
        </span>
      )}
    </form>
  );
}
