import { z } from "zod";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  /** Public site URL used in auth email links. Optional in dev. */
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
});

const serverSchema = publicSchema.extend({
  SUPABASE_SECRET_KEY: z.string().min(1),
});

/** Read lazily so `next build` works without env vars. */
export function publicEnv() {
  return publicSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
}

export function serverEnv() {
  return serverSchema.parse({
    ...publicEnv(),
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });
}

const notifySchema = z.object({
  /** When set, notifications go out through Resend; otherwise they're logged. */
  RESEND_API_KEY: z.string().min(1).optional(),
  /** Sender, e.g. "Hove Park Tavern Ladder <ladder@example.com>" (a Resend-verified domain). */
  NOTIFY_FROM: z.string().min(3).optional(),
});

export function notifyEnv() {
  return notifySchema.parse({
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    NOTIFY_FROM: process.env.NOTIFY_FROM || undefined,
  });
}
