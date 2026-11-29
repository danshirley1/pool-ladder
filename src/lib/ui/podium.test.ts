import { describe, expect, it } from "vitest";
import { podiumClass, podiumTextClass } from "./podium";

describe("podiumClass", () => {
  it("colours the top three", () => {
    expect(podiumClass(1)).toContain("bg-brass");
    expect(podiumClass(2)).toContain("bg-silver");
    expect(podiumClass(3)).toContain("bg-bronze");
  });
  it("leaves everyone else plain", () => {
    expect(podiumClass(4)).toBeNull();
    expect(podiumClass(0)).toBeNull();
  });
});

describe("podiumTextClass", () => {
  it("matches the chip colours, with a neutral default", () => {
    expect(podiumTextClass(1)).toBe("text-brass");
    expect(podiumTextClass(2)).toBe("text-silver");
    expect(podiumTextClass(3)).toBe("text-bronze");
    expect(podiumTextClass(9)).toBe("text-cream/80");
  });
});
