import { PROVISIONAL, type MagicLinkLimits } from "@/lib/provisional";

/**
 * App-level magic-link throttle (OPEN_QUESTIONS #16): per-email minimum
 * interval, per-email cap and per-IP cap within a sliding window.
 *
 * In memory: it resets when the process restarts and isn't shared between
 * instances, so it's a speed bump, not a guarantee. A shared limiter needs a
 * table (migration). Pure: no server-only imports; clock and store injectable.
 */

export type RateStore = Map<string, number[]>;

export type MagicLinkLimiter = {
  /** Records the attempt and returns true if allowed; returns false (recording nothing) if limited. */
  allow(input: { email: string; ip?: string | null }): boolean;
};

export function createMagicLinkLimiter({
  limits = PROVISIONAL.magicLink,
  clock = Date.now,
  store = new Map(),
}: {
  limits?: MagicLinkLimits;
  clock?: () => number;
  store?: RateStore;
} = {}): MagicLinkLimiter {
  const recent = (key: string, now: number): number[] => {
    const hits = (store.get(key) ?? []).filter((t) => now - t < limits.windowMs);
    if (hits.length) store.set(key, hits);
    else store.delete(key);
    return hits;
  };

  return {
    allow({ email, ip }) {
      const now = clock();
      const emailKey = `email:${email.trim().toLowerCase()}`;
      const ipKey = ip ? `ip:${ip}` : null;
      const emailHits = recent(emailKey, now);
      const ipHits = ipKey ? recent(ipKey, now) : [];

      const last = emailHits[emailHits.length - 1];
      if (last !== undefined && now - last < limits.perEmailMinIntervalMs) return false;
      if (emailHits.length >= limits.perEmailMax) return false;
      if (ipKey && ipHits.length >= limits.perIpMax) return false;

      store.set(emailKey, [...emailHits, now]);
      if (ipKey) store.set(ipKey, [...ipHits, now]);
      return true;
    },
  };
}

/** The client IP: first hop of X-Forwarded-For, else X-Real-IP, else null. */
export function clientIp(headers: { get(name: string): string | null }): string | null {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const real = headers.get("x-real-ip")?.trim();
  return real || null;
}

/** Process-wide limiter used by the login action. */
export const magicLinkLimiter = createMagicLinkLimiter();
