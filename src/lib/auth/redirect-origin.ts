export const DEV_FALLBACK_ORIGIN = "http://127.0.0.1:3000";
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

/**
 * The origin to put in auth email links. Never trusts Origin/X-Forwarded-Host:
 * 1. NEXT_PUBLIC_SITE_URL when set (its origin only).
 * 2. Otherwise the request's Host header, but only if it's localhost/127.0.0.1 (dev).
 * 3. Otherwise http://127.0.0.1:3000.
 */
export function redirectOrigin({
  siteUrl,
  host,
}: {
  siteUrl?: string | null;
  host?: string | null;
}): string {
  if (siteUrl) {
    try {
      return new URL(siteUrl).origin;
    } catch {
      // invalid: fall through (env.ts validates it, so this is belt and braces)
    }
  }
  if (host && /^[a-z0-9.:[\]-]+$/i.test(host)) {
    try {
      const url = new URL(`http://${host}`);
      if (LOCAL_HOSTNAMES.has(url.hostname) && url.host === host.toLowerCase()) {
        return url.origin;
      }
    } catch {
      // fall through
    }
  }
  return DEV_FALLBACK_ORIGIN;
}
