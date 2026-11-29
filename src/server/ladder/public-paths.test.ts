import { describe, expect, it } from "vitest";
import { isPublicPath, joinGateHref, loggedOutGate } from "./public-paths";
import { staffLoginHref } from "./staff-login";

describe("loggedOutGate", () => {
  it.each([
    "/board",
    "/results",
    "/prizes",
    "/play",
    "/play/abc",
    "/matches",
    "/report",
    "/challenges",
  ])("sends logged-out %s to the join gate", (path) => {
    expect(loggedOutGate(path, "")).toEqual({
      kind: "redirect",
      to: `/join?next=${encodeURIComponent(path)}`,
    });
  });

  it("keeps the query string in next", () => {
    expect(loggedOutGate("/results", "?status=void&before=x")).toEqual({
      kind: "redirect",
      to: `/join?next=${encodeURIComponent("/results?status=void&before=x")}`,
    });
  });

  it("drops an unsafe next", () => {
    expect(loggedOutGate("//evil.example", "")).toEqual({ kind: "redirect", to: "/join" });
    expect(joinGateHref("https://evil.example/board")).toBe("/join");
    expect(joinGateHref("/\\evil.example")).toBe("/join");
    expect(joinGateHref(undefined)).toBe("/join");
  });

  it.each([
    "/",
    "/welcome",
    "/how-it-works",
    "/login",
    "/join",
    "/terms",
    "/privacy",
    "/bar",
    "/api/bar",
    "/api/cron",
    "/auth/callback",
  ])("allows %s", (path) => {
    expect(loggedOutGate(path, "?x=1")).toEqual({ kind: "allow" });
  });

  it("doesn't treat look-alike paths as public", () => {
    expect(isPublicPath("/barn")).toBe(false);
    expect(isPublicPath("/join/extra")).toBe(false);
    expect(isPublicPath("/termsx")).toBe(false);
  });

  it("answers 401 for private API routes instead of redirecting", () => {
    expect(loggedOutGate("/api/board", "")).toEqual({ kind: "unauthorized" });
    expect(loggedOutGate("/api/anything-new", "")).toEqual({ kind: "unauthorized" });
  });

  it("sends staff URLs to staff login", () => {
    expect(loggedOutGate("/staff/results", "?page=2")).toEqual({
      kind: "redirect",
      to: staffLoginHref("/staff/results?page=2"),
    });
    expect(loggedOutGate("/staff", "")).toEqual({ kind: "redirect", to: staffLoginHref("/staff") });
  });
});
