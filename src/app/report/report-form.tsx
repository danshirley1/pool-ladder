"use client";

import { useActionState } from "react";
import { Field, FormError, RadioGroup, SelectField, SubmitButton } from "@/components/felt";
import { reportAction, type ReportState } from "./actions";

const initial: ReportState = { error: null };

export function ReportForm({
  opponents,
  today,
  defaultOpponent = null,
}: {
  opponents: { playerId: string; displayName: string; position: number }[];
  today: string;
  defaultOpponent?: string | null;
}) {
  const [state, action, pending] = useActionState(reportAction, initial);
  const v = state.values ?? {};

  return (
    // key: remount with the echoed values after an error so nothing typed is lost.
    <form key={JSON.stringify(v)} action={action} className="space-y-4">
      <SelectField
        label="Opponent"
        name="opponentId"
        required
        defaultValue={v.opponentId ?? defaultOpponent ?? ""}
      >
        <option value="" disabled>
          Choose a player…
        </option>
        {opponents.map((o) => (
          <option key={o.playerId} value={o.playerId}>
            #{o.position} {o.displayName}
          </option>
        ))}
      </SelectField>

      <RadioGroup
        legend="Who won?"
        name="winner"
        defaultValue={v.winner}
        options={[
          { value: "me", label: "I won" },
          { value: "opponent", label: "They won" },
        ]}
      />

      <div className="grid grid-cols-2 gap-3">
        <Field
          label="My frames"
          name="myFrames"
          type="number"
          inputMode="numeric"
          min={0}
          max={99}
          step={1}
          required
          defaultValue={v.myFrames}
        />
        <Field
          label="Their frames"
          name="opponentFrames"
          type="number"
          inputMode="numeric"
          min={0}
          max={99}
          step={1}
          required
          defaultValue={v.opponentFrames}
        />
      </div>

      <RadioGroup
        legend="Rules"
        name="rules"
        defaultValue={v.rules ?? "epa"}
        options={[
          { value: "epa", label: "EPA" },
          { value: "international", label: "International" },
        ]}
      />

      <Field
        label="Date played"
        name="playedOn"
        type="date"
        max={today}
        required
        defaultValue={v.playedOn ?? today}
      />

      {state.error && <FormError>{state.error}</FormError>}

      <SubmitButton pending={pending} pendingText="Sending…">
        Send result
      </SubmitButton>
    </form>
  );
}
