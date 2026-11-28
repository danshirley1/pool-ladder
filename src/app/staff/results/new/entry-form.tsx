"use client";

import { useActionState } from "react";
import { Field, FormError, RadioGroup, SelectField, SubmitButton } from "@/components/felt";
import { enterResultAction, type StaffFormState } from "../actions";

const initial: StaffFormState = { error: null };

type Player = { playerId: string; displayName: string; position: number; managed: boolean };

function PlayerSelect({
  label,
  name,
  players,
  value,
}: {
  label: string;
  name: string;
  players: Player[];
  value?: string;
}) {
  return (
    <SelectField label={label} name={name} required defaultValue={value ?? ""}>
      <option value="" disabled>
        Choose a player…
      </option>
      {players.map((p) => (
        <option key={p.playerId} value={p.playerId}>
          #{p.position} {p.displayName}
          {p.managed ? " (managed)" : ""}
        </option>
      ))}
    </SelectField>
  );
}

export function EntryForm({ players, today }: { players: Player[]; today: string }) {
  const [state, action, pending] = useActionState(enterResultAction, initial);
  const v = state.values ?? {};

  return (
    <form key={JSON.stringify(v)} action={action} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <PlayerSelect label="Player A" name="playerAId" players={players} value={v.playerAId} />
        <PlayerSelect label="Player B" name="opponentId" players={players} value={v.opponentId} />
      </div>

      <RadioGroup
        legend="Who won?"
        name="winner"
        defaultValue={v.winner}
        options={[
          { value: "me", label: "Player A" },
          { value: "opponent", label: "Player B" },
        ]}
      />

      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Player A frames"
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
          label="Player B frames"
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

      <SubmitButton pending={pending} pendingText="Saving…">
        Enter result (applies now)
      </SubmitButton>
    </form>
  );
}
