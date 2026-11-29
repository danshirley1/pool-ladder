import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/supabase/database.types";
import { fail, LadderError } from "@/server/ladder/errors";
import { fetchAllPages } from "@/server/ladder/paginate";
import type { Actor } from "@/server/ladder/service";
import {
  mergeUsers,
  roleRpcError,
  sortUsers,
  USER_ROLES,
  type AdminUserRow,
  type AuthUserLike,
  type PlayerLink,
  type StaffLink,
  type UserRole,
} from "./user-rules";

type Admin = SupabaseClient<Database>;

/** Auth admin API page size (Supabase caps it; keep it modest) and a runaway guard. */
export const AUTH_PAGE_SIZE = 200;
const AUTH_MAX_PAGES = 500;

/** What the user service needs; Supabase (admin client) in production, a fake in tests. */
export type UserStore = {
  /** One page of auth users (1-based). */
  authUsersPage(page: number, perPage: number): Promise<AuthUserLike[]>;
  players(): Promise<PlayerLink[]>;
  staff(): Promise<StaffLink[]>;
  setStaffRole(
    actorUserId: string,
    targetUserId: string,
    role: UserRole,
  ): Promise<{ error: { message: string; code?: string } | null }>;
};

function supabaseUserStore(db: Admin): UserStore {
  return {
    async authUsersPage(page, perPage) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage });
      if (error) throw new Error(error.message, { cause: error });
      return data.users as AuthUserLike[];
    },
    async players() {
      const rows = await fetchAllPages((from, to) =>
        db
          .from("players")
          .select("id, user_id, display_name, position, active")
          .not("user_id", "is", null)
          .order("id")
          .range(from, to),
      );
      return rows.map((r) => ({
        userId: r.user_id as string,
        displayName: r.display_name,
        position: r.position,
        active: r.active,
      }));
    },
    async staff() {
      const rows = await fetchAllPages((from, to) =>
        db.from("staff_members").select("user_id, role").order("user_id").range(from, to),
      );
      return rows.map((r) => ({ userId: r.user_id, role: r.role }));
    },
    async setStaffRole(actorUserId, targetUserId, role) {
      const { error } = await db.rpc("set_staff_role", {
        p_actor: actorUserId,
        p_target: targetUserId,
        p_role: role,
      });
      return { error };
    },
  };
}

/** The service runs only for staff; the RPC re-checks super admin itself. */
function assertStaff(actor: Actor): asserts actor is Actor & { kind: "staff" } {
  if (actor.kind !== "staff") throw new LadderError("forbidden", "Super admins only");
}

/** Every auth user, page by page, until a short page. */
export async function allAuthUsers(store: UserStore, perPage = AUTH_PAGE_SIZE) {
  const all: AuthUserLike[] = [];
  for (let page = 1; page <= AUTH_MAX_PAGES; page++) {
    const users = await store.authUsersPage(page, perPage);
    all.push(...users);
    if (users.length < perPage) return all;
  }
  throw new Error(`listUsers: more than ${AUTH_MAX_PAGES} pages of users`);
}

/** All users with their player and staff role, super admins first. */
export async function listUsers(db: Admin, actor: Actor, now = new Date()) {
  return listUsersWith(supabaseUserStore(db), actor, now);
}

export async function listUsersWith(
  store: UserStore,
  actor: Actor,
  now = new Date(),
): Promise<AdminUserRow[]> {
  assertStaff(actor);
  const [users, players, staff] = await Promise.all([
    allAuthUsers(store),
    store.players(),
    store.staff(),
  ]);
  return sortUsers(mergeUsers(users, players, staff, now));
}

const setRoleInput = z.object({
  targetUserId: z.uuid("That user couldn't be found"),
  role: z.enum(USER_ROLES as [UserRole, ...UserRole[]], "That isn't a valid role."),
});

/** Grant, change or remove a staff role ('none' removes it). */
export async function setRole(db: Admin, actor: Actor, targetUserId: string, role: string) {
  return setRoleWith(supabaseUserStore(db), actor, targetUserId, role);
}

export async function setRoleWith(
  store: UserStore,
  actor: Actor,
  targetUserId: string,
  role: string,
): Promise<void> {
  assertStaff(actor);
  const parsed = setRoleInput.safeParse({ targetUserId, role });
  if (!parsed.success) {
    throw new LadderError("invalid", parsed.error.issues[0]?.message ?? "That doesn't look right");
  }
  const { error } = await store.setStaffRole(
    actor.userId,
    parsed.data.targetUserId,
    parsed.data.role,
  );
  if (!error) return;
  const mapped = roleRpcError(error);
  if (mapped) throw mapped;
  fail(error); // unknown: rethrown as a plain Error, never swallowed
}
