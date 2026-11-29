import type { AdminUserRow, UserRole } from "@/server/admin/user-rules";

/** Pure helpers for the /staff/users list. No server-only imports. */

/** Case-insensitive match on ladder name or email. A blank query keeps everyone. */
export function filterUsers<T extends Pick<AdminUserRow, "email" | "player">>(
  rows: readonly T[],
  query: string,
): T[] {
  const needle = query.trim().toLocaleLowerCase("en-GB");
  if (!needle) return [...rows];
  return rows.filter((r) =>
    [r.player?.displayName, r.email].some((v) => v?.toLocaleLowerCase("en-GB").includes(needle)),
  );
}

/** The main label: ladder name, else email, else a neutral placeholder (never the raw id). */
export function userLabel(r: Pick<AdminUserRow, "email" | "player">): string {
  return r.player?.displayName ?? r.email ?? "No email";
}

export const ROLE_LABEL: Record<UserRole, string> = {
  super_admin: "Super admin",
  staff: "Staff",
  none: "No staff access",
};

/** Button text for moving a user to `role`. "none" removes staff access; it never deletes anyone. */
export const ROLE_ACTION: Record<UserRole, string> = {
  super_admin: "Make super admin",
  staff: "Make staff",
  none: "Remove staff access",
};

/** The roles a user could be moved to from `current`, most privileged first. */
export function otherRoles(current: UserRole): UserRole[] {
  return (["super_admin", "staff", "none"] as const).filter((r) => r !== current);
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "29 Nov 2026" in London time, or "Never signed in". */
export function signInText(iso: string | null): string {
  if (!iso) return "Never signed in";
  const t = Date.parse(iso);
  return Number.isFinite(t) ? `Last signed in ${dateFmt.format(t)}` : "Never signed in";
}
