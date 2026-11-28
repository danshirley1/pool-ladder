"use client";

import { useActionState } from "react";
import { joinAction, type JoinState } from "./actions";

const initial: JoinState = { error: null };

export function JoinForm() {
  const [state, action, pending] = useActionState(joinAction, initial);

  return (
    <form action={action} className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium">Name on the ladder</span>
        <input
          type="text"
          name="displayName"
          required
          maxLength={60}
          autoComplete="name"
          className="mt-1 block w-full rounded-md border border-green-900/30 px-3 py-2 focus:border-amber-500 focus:outline-none"
        />
      </label>
      {state.error && (
        <p className="text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-green-900 px-4 py-2 font-semibold text-amber-300 hover:bg-green-800 disabled:opacity-60"
      >
        {pending ? "Joining…" : "Join the ladder"}
      </button>
    </form>
  );
}
