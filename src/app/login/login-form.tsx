"use client";

import { useActionState } from "react";
import { sendMagicLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm({ next, linkFailed }: { next: string | null; linkFailed: boolean }) {
  const [state, action, pending] = useActionState(sendMagicLink, initial);

  if (state.status === "sent") {
    return (
      <div className="rounded-md border border-green-900/20 bg-green-50 p-4" role="status">
        <p className="font-semibold text-green-900">Check your email</p>
        <p className="mt-1 text-sm">
          We sent a login link to <strong>{state.email}</strong>. Open it on this device to log in.
        </p>
      </div>
    );
  }

  const error =
    state.status === "error"
      ? state.message
      : linkFailed
        ? "That login link didn't work or has expired. Request a new one."
        : null;

  return (
    <form action={action} className="space-y-3">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="block">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="mt-1 block w-full rounded-md border border-green-900/30 px-3 py-2 focus:border-amber-500 focus:outline-none"
        />
      </label>
      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-green-900 px-4 py-2 font-semibold text-amber-300 hover:bg-green-800 disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send me a login link"}
      </button>
    </form>
  );
}
