"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { redirectOrigin } from "@/lib/auth/redirect-origin";
import { safeNext } from "@/lib/auth/safe-next";
import { publicEnv } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";
import { clientIp, magicLinkLimiter } from "@/server/auth/rate-limit";

export type LoginState =
  { status: "idle" } | { status: "sent"; email: string } | { status: "error"; message: string };

const emailSchema = z.email("Enter a valid email address");

/** See redirectOrigin: site URL, else a local Host header, else 127.0.0.1:3000. Never Origin/X-Forwarded-Host. */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  return redirectOrigin({ siteUrl: publicEnv().NEXT_PUBLIC_SITE_URL, host: h.get("host") });
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address",
    };
  }

  // Without a site URL, production links would point at 127.0.0.1. Fail loudly instead.
  if (process.env.NODE_ENV === "production" && !publicEnv().NEXT_PUBLIC_SITE_URL) {
    console.error("[login] NEXT_PUBLIC_SITE_URL is not set; refusing to send a magic link");
    return { status: "error", message: "Something went wrong, try again" };
  }

  // App-level throttle (PROVISIONAL.magicLink); never log the email or IP.
  if (!magicLinkLimiter.allow({ email: parsed.data, ip: clientIp(await headers()) })) {
    return { status: "error", message: "Too many attempts. Wait a minute and try again." };
  }

  try {
    const callback = new URL("/auth/callback", await requestOrigin());
    const next = safeNext(formData.get("next"));
    if (next) callback.searchParams.set("next", next);

    const supabase = await createUserClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data,
      options: { emailRedirectTo: callback.toString() },
    });
    if (error) {
      if (error.status !== 429)
        console.error("[login] signInWithOtp failed", error.status, error.code);
      return {
        status: "error",
        message:
          error.status === 429
            ? "Too many attempts. Wait a minute and try again."
            : "We couldn't send the link. Check the address and try again.",
      };
    }
  } catch (e) {
    console.error("[login] sendMagicLink failed", e);
    return { status: "error", message: "Something went wrong, try again" };
  }
  return { status: "sent", email: parsed.data };
}
