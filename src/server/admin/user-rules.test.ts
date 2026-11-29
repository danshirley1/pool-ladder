import { describe, expect, it } from "vitest";
import { LadderError } from "@/server/ladder/errors";
import {
  isBanned,
  mergeUsers,
  roleChangeBlock,
  roleRpcError,
  sortUsers,
  type AdminUserRow,
  type UserRole,
} from "./user-rules";

const now = new Date("2026-11-29T12:00:00Z");

describe("isBanned", () => {
  it("is true only while banned_until is in the future", () => {
    expect(isBanned("2027-01-01T00:00:00Z", now)).toBe(true);
    expect(isBanned("2026-11-01T00:00:00Z", now)).toBe(false);
    expect(isBanned(null, now)).toBe(false);
    expect(isBanned(undefined, now)).toBe(false);
    expect(isBanned("none", now)).toBe(false);
  });
});

describe("mergeUsers", () => {
  const users = [
    {
      id: "u1",
      email: "ann@example.com",
      created_at: "2026-11-01T00:00:00Z",
      last_sign_in_at: "2026-11-28T00:00:00Z",
    },
    {
      id: "u2",
      email: null,
      created_at: "2026-11-02T00:00:00Z",
      banned_until: "2099-01-01T00:00:00Z",
    },
    { id: "u3", created_at: "2026-11-03T00:00:00Z" },
  ];
  const players = [{ userId: "u1", displayName: "Ann", position: 3, active: true }];
  const staff = [
    { userId: "u2", role: "staff" as const },
    { userId: "zz", role: "super_admin" as const }, // no auth user: ignored
  ];

  it("joins player and role by user id, defaulting to no player and role none", () => {
    const rows = mergeUsers(users, players, staff, now);
    expect(rows).toEqual([
      {
        userId: "u1",
        email: "ann@example.com",
        createdAt: "2026-11-01T00:00:00Z",
        lastSignInAt: "2026-11-28T00:00:00Z",
        banned: false,
        player: { displayName: "Ann", position: 3, active: true },
        role: "none",
      },
      {
        userId: "u2",
        email: null,
        createdAt: "2026-11-02T00:00:00Z",
        lastSignInAt: null,
        banned: true,
        player: null,
        role: "staff",
      },
      {
        userId: "u3",
        email: null,
        createdAt: "2026-11-03T00:00:00Z",
        lastSignInAt: null,
        banned: false,
        player: null,
        role: "none",
      },
    ]);
  });
});

const row = (userId: string, role: UserRole, name?: string, email?: string): AdminUserRow => ({
  userId,
  email: email ?? null,
  createdAt: "2026-11-01T00:00:00Z",
  lastSignInAt: null,
  banned: false,
  player: name ? { displayName: name, position: 1, active: true } : null,
  role,
});

describe("sortUsers", () => {
  it("puts super admins, then staff, then others; each by name or email, then id", () => {
    const sorted = sortUsers([
      row("a", "none", "zed"),
      row("b", "staff", undefined, "bob@example.com"),
      row("c", "super_admin", "Mia"),
      row("d", "none", undefined, "amy@example.com"),
      row("e", "staff", "Al"),
      row("f", "super_admin", "carl"),
      row("g", "none"),
    ]);
    expect(sorted.map((r) => r.userId)).toEqual(["f", "c", "e", "b", "d", "g", "a"]);
  });

  it("doesn't mutate its input", () => {
    const input = [row("b", "none", "B"), row("a", "none", "A")];
    sortUsers(input);
    expect(input.map((r) => r.userId)).toEqual(["b", "a"]);
  });
});

describe("roleChangeBlock", () => {
  const rows = [row("me", "super_admin"), row("other", "super_admin"), row("s", "staff")];

  it("allows promoting anyone to super admin, including yourself", () => {
    expect(roleChangeBlock("me", "s", "super_admin", rows)).toBeNull();
    expect(roleChangeBlock("me", "me", "super_admin", rows)).toBeNull();
  });

  it("blocks changing your own role away from super admin", () => {
    expect(roleChangeBlock("me", "me", "staff", rows)).toBe("cannot_demote_self");
    expect(roleChangeBlock("me", "me", "none", rows)).toBe("cannot_demote_self");
  });

  it("allows demoting another super admin while one remains", () => {
    expect(roleChangeBlock("me", "other", "staff", rows)).toBeNull();
  });

  it("blocks demoting or removing the last super admin", () => {
    const one = [row("me", "staff"), row("boss", "super_admin")];
    expect(roleChangeBlock("me", "boss", "staff", one)).toBe("last_super_admin");
    expect(roleChangeBlock("me", "boss", "none", one)).toBe("last_super_admin");
  });

  it("allows staff changes that don't touch super admins", () => {
    expect(roleChangeBlock("me", "s", "none", rows)).toBeNull();
    expect(roleChangeBlock("me", "new", "staff", rows)).toBeNull();
  });
});

describe("roleRpcError", () => {
  it.each([
    ["invalid_role", "invalid", "That isn't a valid role."],
    ["not_super_admin", "forbidden", "Super admins only"],
    [
      "cannot_demote_self",
      "forbidden",
      "You can't remove your own super admin role. Ask another super admin.",
    ],
    ["last_super_admin", "forbidden", "There must always be at least one super admin."],
  ])("maps %s", (marker, code, message) => {
    const err = roleRpcError({ message: `ERROR: ${marker}`, code: "P0001" });
    expect(err).toBeInstanceOf(LadderError);
    expect(err).toMatchObject({ code, message });
  });

  it("returns null for unknown errors and for no error", () => {
    expect(roleRpcError({ message: "connection refused" })).toBeNull();
    expect(roleRpcError(null)).toBeNull();
  });
});
