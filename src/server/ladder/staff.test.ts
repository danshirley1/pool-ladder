import { describe, expect, it } from "vitest";
import { parseManagedPlayerInput, staffGate, staffLoginHref, superAdminGate } from "./staff";

describe("staffGate", () => {
  it("lets staff in", () => {
    expect(staffGate({ signedIn: true, isStaff: true })).toBe("ok");
  });

  it("404s signed-in non-staff", () => {
    expect(staffGate({ signedIn: true, isStaff: false })).toBe("not_found");
  });

  it("sends logged-out users to log in", () => {
    expect(staffGate({ signedIn: false, isStaff: false })).toBe("login");
    // A stale isStaff flag without a session still means log in.
    expect(staffGate({ signedIn: false, isStaff: true })).toBe("login");
  });
});

describe("superAdminGate", () => {
  it("sends logged-out users to log in, even with a stale role", () => {
    expect(superAdminGate({ signedIn: false, staffRole: null })).toBe("login");
    expect(superAdminGate({ signedIn: false, staffRole: "super_admin" })).toBe("login");
  });

  it("404s a signed-in player (no staff role)", () => {
    expect(superAdminGate({ signedIn: true, staffRole: null })).toBe("not_found");
  });

  it("404s plain staff", () => {
    expect(superAdminGate({ signedIn: true, staffRole: "staff" })).toBe("not_found");
  });

  it("lets a super admin in", () => {
    expect(superAdminGate({ signedIn: true, staffRole: "super_admin" })).toBe("ok");
  });
});

describe("parseManagedPlayerInput", () => {
  it("accepts and trims a name", () => {
    const r = parseManagedPlayerInput({ displayName: "  Big Dave  " });
    expect(r.success && r.data.displayName).toBe("Big Dave");
  });

  it.each([
    ["empty", ""],
    ["whitespace", "   "],
    ["61 chars", "x".repeat(61)],
    ["missing", null],
    ["not a string", 42],
  ])("rejects %s", (_label, displayName) => {
    expect(parseManagedPlayerInput({ displayName }).success).toBe(false);
  });

  it("accepts exactly 60 chars", () => {
    expect(parseManagedPlayerInput({ displayName: "x".repeat(60) }).success).toBe(true);
  });
});

describe("staffLoginHref", () => {
  const nextOf = (href: string) => new URL(href, "http://x").searchParams.get("next");

  it.each(["/staff", "/staff/players", "/staff/results/new", "/staff/results?notice=x"])(
    "keeps %s",
    (path) => {
      expect(nextOf(staffLoginHref(path))).toBe(path);
    },
  );

  it.each([
    "/",
    "/matches",
    "/staffroom",
    "//evil.example/staff",
    "/\\evil.example",
    "https://evil.example/staff",
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ])("falls back to /staff for %j", (path) => {
    expect(nextOf(staffLoginHref(path))).toBe("/staff");
  });

  it("starts at /login", () => {
    expect(staffLoginHref("/staff/players")).toBe("/login?next=%2Fstaff%2Fplayers");
  });
});
