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
 * True if this staff user is one of the match's players. Staff may also be
 * players, but nobody (staff included) may report-on-behalf, confirm, dispute
 * or void a match they play in.
 */
export function staffPlaysInMatch(
  staffUserId: string,
  playerUserIds: readonly (string | null | undefined)[],
): boolean {
  return playerUserIds.some((id) => !!id && id === staffUserId);
}

export const OWN_MATCH_MESSAGE = "Staff can't enter or settle a result for a match they play in";
