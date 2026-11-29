import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { allAuthUsers, listUsersWith, setRoleWith } = await import("./users");
import type { UserStore } from "./users";
import type { AuthUserLike, UserRole } from "./user-rules";

const staffActor = { kind: "staff" as const, userId: "11111111-1111-4111-8111-111111111111" };
const playerActor = {
  kind: "player" as const,
  userId: "22222222-2222-4222-8222-222222222222",
  playerId: "p1",
};
const target = "33333333-3333-4333-8333-333333333333";

function authUsers(n: number, prefix = "u"): AuthUserLike[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i}`,
    email: `${prefix}${i}@example.com`,
    created_at: "2026-11-01T00:00:00Z",
  }));
}

function fakeStore(over: Partial<UserStore> = {}, all: AuthUserLike[] = authUsers(3)) {
  const calls: { page: number; perPage: number }[] = [];
  const roleCalls: [string, string, UserRole][] = [];
  const store: UserStore = {
    authUsersPage: async (page, perPage) => {
      calls.push({ page, perPage });
      return all.slice((page - 1) * perPage, page * perPage);
    },
    players: async () => [],
    staff: async () => [],
    setStaffRole: async (a, t, r) => {
      roleCalls.push([a, t, r]);
      return { error: null };
    },
    ...over,
  };
  return { store, calls, roleCalls };
}

describe("allAuthUsers", () => {
  it("pages until a short page", async () => {
    const { store, calls } = fakeStore({}, authUsers(5));
    const users = await allAuthUsers(store, 2);
    expect(users).toHaveLength(5);
    expect(calls.map((c) => c.page)).toEqual([1, 2, 3]);
  });

  it("asks for one more page when the last one is exactly full", async () => {
    const { store, calls } = fakeStore({}, authUsers(4));
    expect(await allAuthUsers(store, 2)).toHaveLength(4);
    expect(calls.map((c) => c.page)).toEqual([1, 2, 3]);
  });
});

describe("listUsersWith", () => {
  it("refuses non-staff", async () => {
    const { store } = fakeStore();
    await expect(listUsersWith(store, playerActor)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("merges players and roles and sorts super admins first", async () => {
    const { store } = fakeStore({
      players: async () => [{ userId: "u0", displayName: "Zoe", position: 4, active: true }],
      staff: async () => [{ userId: "u2", role: "super_admin" }],
    });
    const rows = await listUsersWith(store, staffActor, new Date("2026-11-29T00:00:00Z"));
    expect(rows.map((r) => [r.userId, r.role, r.player?.displayName ?? null])).toEqual([
      ["u2", "super_admin", null],
      ["u1", "none", null],
      ["u0", "none", "Zoe"],
    ]);
  });
});

describe("setRoleWith", () => {
  it("calls the RPC with the actor, target and role", async () => {
    const { store, roleCalls } = fakeStore();
    await setRoleWith(store, staffActor, target, "staff");
    expect(roleCalls).toEqual([[staffActor.userId, target, "staff"]]);
  });

  it("refuses non-staff without calling the RPC", async () => {
    const { store, roleCalls } = fakeStore();
    await expect(setRoleWith(store, playerActor, target, "staff")).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(roleCalls).toEqual([]);
  });

  it("validates the target id and role before calling the RPC", async () => {
    const { store, roleCalls } = fakeStore();
    await expect(setRoleWith(store, staffActor, "not-a-uuid", "staff")).rejects.toMatchObject({
      code: "invalid",
    });
    await expect(setRoleWith(store, staffActor, target, "owner")).rejects.toMatchObject({
      code: "invalid",
    });
    expect(roleCalls).toEqual([]);
  });

  it.each([
    ["invalid_role", "invalid"],
    ["not_super_admin", "forbidden"],
    ["cannot_demote_self", "forbidden"],
    ["last_super_admin", "forbidden"],
  ])("maps the RPC's %s error", async (marker, code) => {
    const { store } = fakeStore({
      setStaffRole: async () => ({ error: { message: marker, code: "P0001" } }),
    });
    await expect(setRoleWith(store, staffActor, target, "none")).rejects.toMatchObject({ code });
  });

  it("rethrows unknown RPC errors as plain errors (not swallowed)", async () => {
    const { store } = fakeStore({
      setStaffRole: async () => ({ error: { message: "connection reset" } }),
    });
    const err = await setRoleWith(store, staffActor, target, "staff").catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("Error");
    expect(err.message).toBe("connection reset");
  });
});
