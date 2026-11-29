"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/felt";
import { joinAction, type JoinState } from "./actions";

const initial: JoinState = { error: null };

export function JoinForm({ next = null }: { next?: string | null }) {
  const [state, action, pending] = useActionState(joinAction, initial);

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label="Name on the ladder"
        type="text"
        name="displayName"
        required
        maxLength={60}
        autoComplete="name"
      />
      {state.error && <FormError>{state.error}</FormError>}
      <p className="text-sm text-cream/75">
        By joining, you agree to the{" "}
        <Link href="/terms" className="text-brass underline underline-offset-4">
          Terms of use
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className="text-brass underline underline-offset-4">
          Privacy policy
        </Link>
        .
      </p>
      <SubmitButton pending={pending} pendingText="Joining…">
        Join the ladder
      </SubmitButton>
    </form>
  );
}
