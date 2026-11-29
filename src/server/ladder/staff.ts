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

/**
 * Super-admin pages: logged out → log in first; anyone signed in who isn't a super admin (players
 * and plain staff alike) → 404.
 */
export function superAdminGate({
  signedIn,
  staffRole,
}: {
  signedIn: boolean;
  staffRole: "staff" | "super_admin" | null;
}): StaffGate {
  if (!signedIn) return "login";
  return staffRole === "super_admin" ? "ok" : "not_found";
}

/** Adding a managed player: same name rules as self-serve join (trimmed, 1–60). */
export function parseManagedPlayerInput(raw: { displayName: unknown }) {
  return joinInput.safeParse(raw);
}

export { staffLoginHref } from "./staff-login";
