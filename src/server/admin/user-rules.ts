import { LadderError } from "@/server/ladder/errors";

/**
 * User-management rules for super admins. Pure: no server-only imports.
 * The database (`public.set_staff_role`) is the source of truth; these helpers merge rows for the
 * list and let the UI explain a refusal before submitting.
 */

export type UserRole = "none" | "staff" | "super_admin";
export const USER_ROLES: readonly UserRole[] = ["none", "staff", "super_admin"];

/** The parts of a Supabase auth user we read. */
export type AuthUserLike = {
  id: string;
  email?: string | null;
  created_at: string;
  last_sign_in_at?: string | null;
  banned_until?: string | null;
};

export type PlayerLink = {
  userId: string;
  displayName: string;
  position: number;
  active: boolean;
};

export type StaffLink = { userId: string; role: "staff" | "super_admin" };

export type AdminUserRow = {
  userId: string;
  email: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  banned: boolean;
  player: { displayName: string; position: number; active: boolean } | null;
  role: UserRole;
};

/** Banned while `banned_until` is in the future ("none"/empty/past/unparseable = not banned). */
export function isBanned(bannedUntil: string | null | undefined, now: Date): boolean {
  if (!bannedUntil) return false;
  const t = Date.parse(bannedUntil);
  return Number.isFinite(t) && t > now.getTime();
}

/** One row per auth user, with their player (if any) and staff role. */
export function mergeUsers(
  users: readonly AuthUserLike[],
  players: readonly PlayerLink[],
  staff: readonly StaffLink[],
  now: Date,
): AdminUserRow[] {
  const playerBy = new Map(players.map((p) => [p.userId, p]));
  const roleBy = new Map(staff.map((s) => [s.userId, s.role]));
  return users.map((u) => {
    const p = playerBy.get(u.id);
    return {
      userId: u.id,
      email: u.email ?? null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      banned: isBanned(u.banned_until, now),
      player: p ? { displayName: p.displayName, position: p.position, active: p.active } : null,
      role: roleBy.get(u.id) ?? "none",
    };
  });
}

const ROLE_ORDER: Record<UserRole, number> = { super_admin: 0, staff: 1, none: 2 };

/** Name for sorting: ladder name, else email, else id. */
function sortName(r: AdminUserRow): string {
  return (r.player?.displayName ?? r.email ?? r.userId).toLocaleLowerCase("en-GB");
}

/** Super admins, then staff, then everyone else; each group by name (or email), then id. */
export function sortUsers(rows: readonly AdminUserRow[]): AdminUserRow[] {
  return [...rows].sort(
    (a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
      sortName(a).localeCompare(sortName(b), "en-GB") ||
      a.userId.localeCompare(b.userId),
  );
}

export type RoleChangeBlock = "cannot_demote_self" | "last_super_admin";

export const ROLE_BLOCK_MESSAGES: Record<RoleChangeBlock, string> = {
  cannot_demote_self: "You can't remove your own super admin role. Ask another super admin.",
  last_super_admin: "There must always be at least one super admin.",
};

/**
 * Why a role change would be refused, or null if it's allowed (for explaining before submit).
 * `rows` is the current user list. The RPC re-checks under a lock.
 */
export function roleChangeBlock(
  actorUserId: string,
  targetUserId: string,
  newRole: UserRole,
  rows: readonly Pick<AdminUserRow, "userId" | "role">[],
): RoleChangeBlock | null {
  if (newRole === "super_admin") return null;
  if (targetUserId === actorUserId) return "cannot_demote_self";
  const target = rows.find((r) => r.userId === targetUserId);
  if (target?.role === "super_admin") {
    const others = rows.filter((r) => r.role === "super_admin" && r.userId !== targetUserId);
    if (others.length === 0) return "last_super_admin";
  }
  return null;
}

const RPC_ERRORS: [string, LadderError["code"], string][] = [
  ["invalid_role", "invalid", "That isn't a valid role."],
  ["not_super_admin", "forbidden", "Super admins only"],
  ["cannot_demote_self", "forbidden", ROLE_BLOCK_MESSAGES.cannot_demote_self],
  ["last_super_admin", "forbidden", ROLE_BLOCK_MESSAGES.last_super_admin],
];

/**
 * Map a set_staff_role error to a LadderError with a clear message. Returns null for anything
 * unrecognised, so the caller can hand it to `fail()` (which never swallows it).
 */
export function roleRpcError(
  error: { message: string; code?: string } | null | undefined,
): LadderError | null {
  if (!error) return null;
  for (const [marker, code, message] of RPC_ERRORS) {
    if (error.message.includes(marker)) {
      return Object.assign(new LadderError(code, message), { cause: error });
    }
  }
  return null;
}
