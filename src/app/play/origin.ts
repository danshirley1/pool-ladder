import "server-only";
import { headers } from "next/headers";
import { redirectOrigin } from "@/lib/auth/redirect-origin";
import { publicEnv } from "@/lib/env";

/**
 * Origin for QR links: the same rule as auth links (NEXT_PUBLIC_SITE_URL,
 * else a local Host, else 127.0.0.1:3000). `npm run dev:lan` sets the site URL
 * to the Mac's LAN address, so codes scanned on a phone work in dev.
 */
export async function linkOrigin(): Promise<string> {
  let siteUrl: string | undefined;
  try {
    siteUrl = publicEnv().NEXT_PUBLIC_SITE_URL;
  } catch {
    siteUrl = undefined;
  }
  return redirectOrigin({ siteUrl, host: (await headers()).get("host") });
}
