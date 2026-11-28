import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LadderError, ladderErrorMessage, type LadderErrorCode } from "./errors";

const GENERIC = "Something went wrong, try again";

describe("ladderErrorMessage", () => {
  const codes: LadderErrorCode[] = [
    "forbidden",
    "not_found",
    "invalid",
    "too_far_apart",
    "not_open",
    "stale_board",
  ];

  it.each(codes)("uses the LadderError's own message for %s", (code) => {
    expect(ladderErrorMessage(new LadderError(code, "Please log in"))).toBe("Please log in");
  });

  it.each(codes)("falls back to a per-code message for %s when the message is empty", (code) => {
    const msg = ladderErrorMessage(new LadderError(code, ""));
    expect(msg).toBeTruthy();
    expect(msg).not.toBe(GENERIC);
  });

  it("treats a whitespace-only message as empty", () => {
    expect(ladderErrorMessage(new LadderError("not_open", "   "))).toBe(
      ladderErrorMessage(new LadderError("not_open", "")),
    );
  });

  it("gives each code its own fallback message", () => {
    const msgs = codes.map((c) => ladderErrorMessage(new LadderError(c, "")));
    expect(new Set(msgs).size).toBe(codes.length);
  });

  it("uses the first Zod issue message", () => {
    const schema = z.object({ a: z.string().min(1, "Name is required"), b: z.number() });
    const result = schema.safeParse({ a: "", b: "nope" });
    expect(result.success).toBe(false);
    expect(ladderErrorMessage(result.error)).toBe("Name is required");
  });

  it("falls back to a generic message for anything else", () => {
    expect(ladderErrorMessage(new Error("db exploded"))).toBe(GENERIC);
    expect(ladderErrorMessage("oops")).toBe(GENERIC);
    expect(ladderErrorMessage(null)).toBe(GENERIC);
    expect(ladderErrorMessage(undefined)).toBe(GENERIC);
  });

  it("keeps LadderError a real Error with its code", () => {
    const err = new LadderError("not_open", "detail");
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe("not_open");
    expect(err.message).toBe("detail");
  });
});
