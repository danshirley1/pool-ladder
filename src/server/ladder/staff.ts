import { safeNext } from "@/lib/auth/safe-next";
import { joinInput } from "./join";

/** Staff-area helpers. Pure: no server-only imports. */

export type StaffGate = "login" | "not_found" | "ok";

/** Logged out → log in first; signed in but not staff → 404 (don't reveal the area exists). */
export function staffGate({
  signedIn,
  isStaff,
}: {
  signedIn: boolean;
  isStaff: boolean;
}): StaffGate {
  if (!signedIn) return "login";
  return isStaff ? "ok" : "not_found";
}

/** Adding a managed player: same name rules as self-serve join (trimmed, 1–60). */
export function parseManagedPlayerInput(raw: { displayName: unknown }) {
  return joinInput.safeParse(raw);
}

/**
 * Where to send a logged-out visitor to a staff page: /login with `next` set to
 * that page. Only safe, same-origin paths under /staff are kept; anything else
 * becomes /staff.
 */
export function staffLoginHref(next: unknown): string {
  const safe = safeNext(next);
  const path = safe && /^\/staff(?:[/?#]|$)/.test(safe) ? safe : "/staff";
  return `/login?next=${encodeURIComponent(path)}`;
}
