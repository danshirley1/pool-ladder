"use client";

import { Mail } from "lucide-react";
import { useActionState } from "react";
import { Field, FormError, FormStatus, SubmitButton } from "@/components/felt";
import { LegalLinks } from "@/components/legal-links";
import { sendMagicLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm({ next, linkFailed }: { next: string | null; linkFailed: boolean }) {
  const [state, action, pending] = useActionState(sendMagicLink, initial);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-brass/15 text-brass">
          <Mail aria-hidden className="size-7" />
        </span>
        <FormStatus title="Check your email">
          We sent a login link to <strong className="break-all">{state.email}</strong>. Open it on
          this device to log in.
        </FormStatus>
        <LegalLinks className="justify-center pt-2" />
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
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Email" type="email" name="email" required autoComplete="email" />
      {error && <FormError>{error}</FormError>}
      <SubmitButton pending={pending} pendingText="Sending…">
        Send me a login link
      </SubmitButton>
      <LegalLinks className="justify-center pt-1" />
    </form>
  );
}
