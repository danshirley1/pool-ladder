import "server-only";
import { notFound, redirect } from "next/navigation";
import { requireActor, resolveActor } from "@/server/auth/resolve-actor";
import { LadderError } from "@/server/ladder/errors";
import type { Actor } from "@/server/ladder/service";
import { staffGate } from "@/server/ladder/staff";
import { currentUserAndPlayer } from "../join/current";

/**
 * For staff pages and the layout: logged out → /login?next=…, non-staff → 404.
 * Call it in each page too (layouts aren't re-run on every navigation).
 */
export async function staffPageGuard(next = "/staff"): Promise<Actor & { kind: "staff" }> {
  const { user } = await currentUserAndPlayer();
  const actor = user ? await resolveActor() : null;
  const gate = staffGate({ signedIn: !!user, isStaff: actor?.kind === "staff" });
  if (gate === "login") redirect(`/login?next=${encodeURIComponent(next)}`);
  if (gate === "not_found" || actor?.kind !== "staff") notFound();
  return actor;
}

/** For staff server actions: re-check on the server every time. */
export async function requireStaffAction(): Promise<Actor & { kind: "staff" }> {
  const actor = await requireActor();
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Staff only");
  return actor;
}
