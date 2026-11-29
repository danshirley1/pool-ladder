"use client";

import { Mail } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Field, FormError, FormStatus, SubmitButton } from "@/components/felt";
import { LegalLinks } from "@/components/legal-links";
import { sendMagicLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

/** The agree line for joining, with real links. */
export function JoinAgreement() {
  return (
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
  );
}

/**
 * Email-link form. "login" on /login; "signup" on logged-out /join (same link, sign-up wording and
 * the agree line). Supabase sends one kind of link for new and existing accounts.
 */
export function LoginForm({
  next,
  linkFailed = false,
  mode = "login",
}: {
  next: string | null;
  linkFailed?: boolean;
  mode?: "login" | "signup";
}) {
  const signup = mode === "signup";
  const [state, action, pending] = useActionState(sendMagicLink, initial);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-brass/15 text-brass">
          <Mail aria-hidden className="size-7" />
        </span>
        <FormStatus title="Check your email">
          We sent a login link to <strong className="break-all">{state.email}</strong>. Open it on
          this device to {signup ? "finish signing up" : "log in"}.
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
      {signup && <JoinAgreement />}
      <SubmitButton pending={pending} pendingText="Sending…">
        {signup ? "Email me a sign-up link" : "Send me a login link"}
      </SubmitButton>
      {!signup && <LegalLinks className="justify-center pt-1" />}
    </form>
  );
}
