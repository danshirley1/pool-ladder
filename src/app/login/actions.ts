"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { safeNext } from "@/lib/auth/safe-next";
import { createUserClient } from "@/lib/supabase/server";

export type LoginState =
  { status: "idle" } | { status: "sent"; email: string } | { status: "error"; message: string };

const emailSchema = z.email("Enter a valid email address");

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "127.0.0.1:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address",
    };
  }

  const callback = new URL("/auth/callback", await requestOrigin());
  const next = safeNext(formData.get("next"));
  if (next) callback.searchParams.set("next", next);

  try {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data,
      options: { emailRedirectTo: callback.toString() },
    });
    if (error) {
      return {
        status: "error",
        message:
          error.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : "We couldn't send the link. Check the address and try again.",
      };
    }
  } catch {
    return { status: "error", message: "Something went wrong, try again" };
  }
  return { status: "sent", email: parsed.data };
}
