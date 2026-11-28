import { safeNext } from "@/lib/auth/safe-next";

/**
 * Where to send a logged-out visitor to a staff page: /login with `next` set to
 * that page. Only safe, same-origin paths under /staff are kept; anything else
 * becomes /staff. Kept free of Zod/schema imports so middleware stays small.
 */
export function staffLoginHref(next: unknown): string {
  const safe = safeNext(next);
  const path = safe && /^\/staff(?:[/?#]|$)/.test(safe) ? safe : "/staff";
  return `/login?next=${encodeURIComponent(path)}`;
}
