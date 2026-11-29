import { describe, expect, it } from "vitest";
import { hidesTabBar, isActivePath } from "./active-path";

describe("isActivePath", () => {
  it("matches the board only on /", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/results", "/")).toBe(false);
  });

  it("matches a section and its sub-pages", () => {
    expect(isActivePath("/play", "/play")).toBe(true);
    expect(isActivePath("/play/invite/abc", "/play")).toBe(true);
    expect(isActivePath("/players", "/play")).toBe(false);
  });

  it("honours exact", () => {
    expect(isActivePath("/staff/players", "/staff", true)).toBe(false);
    expect(isActivePath("/staff", "/staff", true)).toBe(true);
  });

  it("handles a missing pathname", () => {
    expect(isActivePath(null, "/")).toBe(false);
  });

  it("hides the tab bar on full-screen pages only", () => {
    expect(hidesTabBar("/bar")).toBe(true);
    expect(hidesTabBar("/play/print")).toBe(true);
    expect(hidesTabBar("/play")).toBe(false);
    expect(hidesTabBar("/")).toBe(false);
  });
});
