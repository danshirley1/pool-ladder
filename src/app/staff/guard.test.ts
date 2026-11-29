import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

class Redirect extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}
class NotFound extends Error {}
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Redirect(to);
  },
  notFound: () => {
    throw new NotFound("not found");
  },
}));

type Actor =
  { kind: "staff"; userId: string } | { kind: "player"; userId: string; playerId: string };
let user: { id: string } | null = null;
let actor: Actor | null = null;
let role: "staff" | "super_admin" | null = null;
vi.mock("../join/current", () => ({
  currentUserAndPlayer: async () => ({ user, playerId: null }),
}));
vi.mock("@/server/auth/resolve-actor", async () => {
  const { LadderError } = await import("@/server/ladder/errors");
  return {
    resolveActor: async () => actor,
    currentStaffRole: async () => role,
    requireActor: async () => {
      if (!actor) throw new LadderError("forbidden", "Please log in");
      return actor;
    },
  };
});

const {
  requireStaffAction,
  requireSuperAdminAction,
  staffLayoutGate,
  staffPageGuard,
  superAdminPageGuard,
} = await import("./guard");

beforeEach(() => {
  user = null;
  actor = null;
  role = null;
});

describe("staffPageGuard", () => {
  it("redirects logged-out visitors to /login with this page as next", async () => {
    await expect(staffPageGuard("/staff/players")).rejects.toMatchObject({
      to: "/login?next=%2Fstaff%2Fplayers",
    });
  });

  it("404s a signed-in player", async () => {
    user = { id: "u1" };
    actor = { kind: "player", userId: "u1", playerId: "p1" };
    await expect(staffPageGuard("/staff")).rejects.toBeInstanceOf(NotFound);
  });

  it("404s a signed-in user who is neither staff nor a player", async () => {
    user = { id: "u1" };
    await expect(staffPageGuard("/staff")).rejects.toBeInstanceOf(NotFound);
  });

  it("lets staff through and returns the staff actor", async () => {
    user = { id: "u1" };
    actor = { kind: "staff", userId: "u1" };
    await expect(staffPageGuard("/staff/results")).resolves.toEqual(actor);
  });
});

describe("staffLayoutGate", () => {
  it("shows staff chrome only to staff, leaves logged-out to the page, 404s others", async () => {
    await expect(staffLayoutGate()).resolves.toBe(false);
    user = { id: "u1" };
    actor = { kind: "player", userId: "u1", playerId: "p1" };
    await expect(staffLayoutGate()).rejects.toBeInstanceOf(NotFound);
    actor = { kind: "staff", userId: "u1" };
    await expect(staffLayoutGate()).resolves.toBe(true);
  });
});

describe("requireStaffAction", () => {
  it("throws forbidden with no actor", async () => {
    await expect(requireStaffAction()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("throws forbidden for a player", async () => {
    actor = { kind: "player", userId: "u1", playerId: "p1" };
    await expect(requireStaffAction()).rejects.toMatchObject({
      code: "forbidden",
      message: "Staff only",
    });
  });

  it("returns the staff actor", async () => {
    actor = { kind: "staff", userId: "u1" };
    await expect(requireStaffAction()).resolves.toEqual(actor);
  });
});

describe("superAdminPageGuard", () => {
  it("redirects logged-out visitors to /login with this page as next", async () => {
    await expect(superAdminPageGuard("/staff/users")).rejects.toMatchObject({
      to: "/login?next=%2Fstaff%2Fusers",
    });
  });

  it("404s a signed-in player", async () => {
    user = { id: "u1" };
    actor = { kind: "player", userId: "u1", playerId: "p1" };
    await expect(superAdminPageGuard("/staff/users")).rejects.toBeInstanceOf(NotFound);
  });

  it("404s plain staff", async () => {
    user = { id: "u1" };
    actor = { kind: "staff", userId: "u1" };
    role = "staff";
    await expect(superAdminPageGuard("/staff/users")).rejects.toBeInstanceOf(NotFound);
  });

  it("lets a super admin through and returns the staff actor", async () => {
    user = { id: "u1" };
    actor = { kind: "staff", userId: "u1" };
    role = "super_admin";
    await expect(superAdminPageGuard("/staff/users")).resolves.toEqual(actor);
  });
});

describe("requireSuperAdminAction", () => {
  it("throws forbidden with no actor", async () => {
    await expect(requireSuperAdminAction()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("throws forbidden for a player", async () => {
    actor = { kind: "player", userId: "u1", playerId: "p1" };
    await expect(requireSuperAdminAction()).rejects.toMatchObject({
      code: "forbidden",
      message: "Super admins only",
    });
  });

  it("throws forbidden for plain staff", async () => {
    actor = { kind: "staff", userId: "u1" };
    role = "staff";
    await expect(requireSuperAdminAction()).rejects.toMatchObject({
      code: "forbidden",
      message: "Super admins only",
    });
  });

  it("returns the staff actor for a super admin", async () => {
    actor = { kind: "staff", userId: "u1" };
    role = "super_admin";
    await expect(requireSuperAdminAction()).resolves.toEqual(actor);
  });
});
