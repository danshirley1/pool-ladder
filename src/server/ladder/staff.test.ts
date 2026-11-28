import { describe, expect, it } from "vitest";
import { parseManagedPlayerInput, staffGate, staffPlaysInMatch } from "./staff";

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

describe("staffPlaysInMatch (can't act on own match)", () => {
  it("is true when the staff member is either player", () => {
    expect(staffPlaysInMatch("u-staff", ["u-staff", "u-ann"])).toBe(true);
    expect(staffPlaysInMatch("u-staff", ["u-ann", "u-staff"])).toBe(true);
  });

  it("is false for other people's matches, including managed (null) players", () => {
    expect(staffPlaysInMatch("u-staff", ["u-ann", "u-bob"])).toBe(false);
    expect(staffPlaysInMatch("u-staff", [null, null])).toBe(false);
    expect(staffPlaysInMatch("u-staff", [undefined, "u-ann"])).toBe(false);
  });

  it("never matches an empty staff id", () => {
    expect(staffPlaysInMatch("", [null, ""])).toBe(false);
  });
});
