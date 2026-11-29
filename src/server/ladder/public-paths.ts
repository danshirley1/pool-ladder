import { safeNext } from "@/lib/auth/safe-next";
import { staffLoginHref } from "./staff-login";

/**
 * Pages and routes a logged-out visitor may open. Everything else is gated, so a new page is
 * private by default. Kept free of Zod/schema imports so middleware stays small.
 */
const PUBLIC_EXACT = new Set([
  "/",
  "/welcome",
  "/how-it-works",
  "/login",
  "/join",
  "/terms",
  "/privacy",
]);
const PUBLIC_TREES = ["/auth", "/bar", "/api/bar", "/api/cron"];

const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`);

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_EXACT.has(pathname) || PUBLIC_TREES.some((root) => under(pathname, root));
}

/** The sign-up gate: /join, carrying the page they asked for when it's a safe same-origin path. */
export function joinGateHref(next: unknown): string {
  const safe = safeNext(next);
  return safe ? `/join?next=${encodeURIComponent(safe)}` : "/join";
}

/** "Already on the ladder? Log in" from the sign-up page: log in, then back to the same join URL. */
export function loginFromJoinHref(next: unknown): string {
  return `/login?next=${encodeURIComponent(joinGateHref(next))}`;
}

/**
 * "New to the ladder? Join" from /login. A join `next` is used as is; a staff `next` gives plain
 * /join (staff aren't signing up as players); any other safe `next` rides along as /join?next=….
 */
export function signUpFromLoginHref(next: unknown): string {
  const safe = safeNext(next);
  if (!safe) return "/join";
  const path = safe.split(/[?#]/)[0];
  if (path === "/join") return safe;
  if (under(path, "/staff")) return "/join";
  return joinGateHref(safe);
}

export type LoggedOutGate =
  | { kind: "allow" }
  | { kind: "redirect"; to: string }
  /** API routes answer 401 JSON rather than redirecting. */
  | { kind: "unauthorized" };

/** What to do with a logged-out request for `pathname` + `search` ("?a=1" or ""). */
export function loggedOutGate(pathname: string, search: string): LoggedOutGate {
  if (isPublicPath(pathname)) return { kind: "allow" };
  if (under(pathname, "/api")) return { kind: "unauthorized" };
  const target = pathname + search;
  if (under(pathname, "/staff")) return { kind: "redirect", to: staffLoginHref(target) };
  return { kind: "redirect", to: joinGateHref(target) };
}
