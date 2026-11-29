import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentStaffRole, requireActor, resolveActor } from "@/server/auth/resolve-actor";
import { LadderError } from "@/server/ladder/errors";
import type { Actor } from "@/server/ladder/service";
import { staffGate, staffLoginHref, superAdminGate, type StaffGate } from "@/server/ladder/staff";
import { currentUserAndPlayer } from "../join/current";

async function decide(): Promise<{ gate: StaffGate; actor: Actor | null }> {
  const { user } = await currentUserAndPlayer();
  const actor = user ? await resolveActor() : null;
  return { gate: staffGate({ signedIn: !!user, isStaff: actor?.kind === "staff" }), actor };
}

/**
 * For the layout: 404s non-staff, but leaves logged-out visitors to the page,
 * which knows its own path for /login?next=… Returns whether to show staff chrome.
 */
export async function staffLayoutGate(): Promise<boolean> {
  const { gate } = await decide();
  if (gate === "not_found") notFound();
  return gate === "ok";
}

/**
 * For every staff page (layouts aren't re-run on every navigation): logged out
 * → /login?next=<this page>, non-staff → 404.
 */
export async function staffPageGuard(path: string): Promise<Actor & { kind: "staff" }> {
  const { gate, actor } = await decide();
  if (gate === "login") redirect(staffLoginHref(path));
  if (gate === "not_found" || actor?.kind !== "staff") notFound();
  return actor;
}

/** For staff server actions: re-check on the server every time. */
export async function requireStaffAction(): Promise<Actor & { kind: "staff" }> {
  const actor = await requireActor();
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  return actor;
}

/**
 * For super-admin pages: logged out → /login?next=<this page>; signed in but not a super admin
 * (including plain staff) → 404.
 */
export async function superAdminPageGuard(path: string): Promise<Actor & { kind: "staff" }> {
  const { user } = await currentUserAndPlayer();
  const role = user ? await currentStaffRole() : null;
  const gate = superAdminGate({ signedIn: !!user, staffRole: role });
  if (gate === "login") redirect(staffLoginHref(path));
  const actor = await resolveActor();
  if (gate === "not_found" || actor?.kind !== "staff") notFound();
  return actor;
}

/** For super-admin server actions: re-check on the server every time. */
export async function requireSuperAdminAction(): Promise<Actor & { kind: "staff" }> {
  const actor = await requireActor();
  if (actor.kind !== "staff" || (await currentStaffRole()) !== "super_admin") {
    throw new LadderError("forbidden", "Super admins only");
  }
  return actor;
}
