import { describe, expect, it } from "vitest";
import { filterUsers, otherRoles, signInText, userLabel } from "./view";

const rows = [
  { email: "ann@example.com", player: { displayName: "Ann Lee", position: 1, active: true } },
  { email: "bob@pub.co.uk", player: null },
  { email: null, player: { displayName: "Cara", position: 2, active: false } },
  { email: null, player: null },
];

describe("filterUsers", () => {
  it("keeps everyone for a blank query", () => {
    expect(filterUsers(rows, "  ")).toHaveLength(4);
  });
  it("matches ladder names and emails, case-insensitively", () => {
    expect(filterUsers(rows, "LEE").map(userLabel)).toEqual(["Ann Lee"]);
    expect(filterUsers(rows, "pub.co").map(userLabel)).toEqual(["bob@pub.co.uk"]);
    expect(filterUsers(rows, "a").map(userLabel)).toEqual(["Ann Lee", "Cara"]);
  });
  it("returns nothing when no one matches", () => {
    expect(filterUsers(rows, "zzz")).toEqual([]);
  });
});

describe("userLabel", () => {
  it("prefers the ladder name, then email, never an id", () => {
    expect(rows.map(userLabel)).toEqual(["Ann Lee", "bob@pub.co.uk", "Cara", "No email"]);
  });
});

describe("otherRoles", () => {
  it("lists the roles you can move to, most privileged first", () => {
    expect(otherRoles("none")).toEqual(["super_admin", "staff"]);
    expect(otherRoles("staff")).toEqual(["super_admin", "none"]);
    expect(otherRoles("super_admin")).toEqual(["staff", "none"]);
  });
});

describe("signInText", () => {
  it("formats in London time", () => {
    expect(signInText("2026-11-29T23:30:00Z")).toBe("Last signed in 29 Nov 2026");
    expect(signInText("2026-07-31T23:30:00Z")).toBe("Last signed in 1 Aug 2026");
  });
  it("handles never and junk", () => {
    expect(signInText(null)).toBe("Never signed in");
    expect(signInText("nope")).toBe("Never signed in");
  });
});
