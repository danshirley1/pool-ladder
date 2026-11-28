"use client";

import { useActionState } from "react";
import { Field, FormError, FormStatus, SubmitButton } from "@/components/felt";
import {
  addPlayerAction,
  toggleActiveAction,
  type AddPlayerState,
  type ToggleState,
} from "./actions";

const addInitial: AddPlayerState = { error: null, added: null };

export function AddPlayerForm() {
  const [state, action, pending] = useActionState(addPlayerAction, addInitial);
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
  return (
    <form action={action} className="inline">
      <input type="hidden" name="playerId" value={playerId} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`${active ? "Mark inactive" : "Mark active"}: ${name}`}
        className="rounded border border-brass/60 px-2 py-0.5 text-xs text-brass hover:bg-felt-light disabled:opacity-60"
      >
        {pending ? "…" : active ? "Mark inactive" : "Mark active"}
      </button>
      {state.error && (
        <span role="alert" className="ml-2 text-xs text-red-200">
          {state.error}
        </span>
      )}
    </form>
  );
}
