import { describe, expect, it } from "vitest";
import { parseJoinInput } from "./join";

describe("parseJoinInput", () => {
  it("accepts a normal name and trims it", () => {
    const r = parseJoinInput({ displayName: "  Ronnie O'Sullivan  " });
    expect(r.success).toBe(true);
    expect(r.data?.displayName).toBe("Ronnie O'Sullivan");
  });

  it("accepts exactly 60 characters", () => {
    expect(parseJoinInput({ displayName: "a".repeat(60) }).success).toBe(true);
  });

  it("rejects an empty name", () => {
    const r = parseJoinInput({ displayName: "" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Enter the name to show on the ladder");
  });

  it("rejects a whitespace-only name", () => {
    const r = parseJoinInput({ displayName: "   \t " });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Enter the name to show on the ladder");
  });

  it("rejects 61 characters", () => {
    const r = parseJoinInput({ displayName: "a".repeat(61) });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Keep your name to 60 characters or fewer");
  });

  it("rejects a missing name", () => {
    expect(parseJoinInput({ displayName: null }).success).toBe(false);
  });
});
