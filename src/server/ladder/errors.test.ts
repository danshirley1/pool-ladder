import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  fail,
  isUniqueViolation,
  LadderError,
  ladderErrorMessage,
  type LadderErrorCode,
} from "./errors";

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

describe("fail", () => {
  const catchErr = (error: Parameters<typeof fail>[0]) => {
    try {
      fail(error);
    } catch (e) {
      return e;
    }
    return undefined;
  };

  it.each([null, undefined])("does nothing for %s", (error) => {
    expect(catchErr(error)).toBeUndefined();
  });

  it.each([
    ["stale_board: board changed under you", "stale_board"],
    ['ERROR: P0001: match_not_open (match 123 is "confirmed")', "not_open"],
    ["match_not_found for id 9f1c...", "not_found"],
  ] as const)("maps %j to a friendly %s LadderError", (message, code) => {
    const e = catchErr({ message });
    expect(e).toBeInstanceOf(LadderError);
    expect((e as LadderError).code).toBe(code);
    const shown = ladderErrorMessage(e);
    expect(shown).not.toContain(message);
    expect(shown).not.toMatch(/match_not|stale_board|P0001/);
    expect(shown).toBe(ladderErrorMessage(new LadderError(code, "")));
  });

  it("keeps the raw DB error as cause for logging", () => {
    const raw = { message: "match_not_open", code: "P0001" };
    expect((catchErr(raw) as Error).cause).toBe(raw);
  });

  it("turns any other DB error into a plain Error shown as the generic message", () => {
    const raw = { message: 'duplicate key value violates unique constraint "x"', code: "23505" };
    const e = catchErr(raw);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(LadderError);
    expect(ladderErrorMessage(e)).toBe(GENERIC);
    expect(ladderErrorMessage(e)).not.toContain("duplicate key");
  });
});

describe("isUniqueViolation", () => {
  const dup = { code: "23505", message: 'duplicate key value violates "players_user_id_key"' };

  it("detects 23505", () => {
    expect(isUniqueViolation(dup)).toBe(true);
    expect(isUniqueViolation(dup, "user_id")).toBe(true);
  });

  it("checks the hint against the message", () => {
    expect(isUniqueViolation(dup, "position")).toBe(false);
  });

  it.each([null, undefined, { code: "23503", message: "fk" }, { message: "no code" }])(
    "is false for %j",
    (e) => {
      expect(isUniqueViolation(e)).toBe(false);
    },
  );
});
