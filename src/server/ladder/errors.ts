import { ZodError } from "zod";

export type LadderErrorCode =
  "forbidden" | "not_found" | "invalid" | "too_far_apart" | "not_open" | "stale_board";

export class LadderError extends Error {
  constructor(
    public code: LadderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "LadderError";
  }
}

const GENERIC = "Something went wrong, try again";

const MESSAGES: Record<LadderErrorCode, string> = {
  forbidden: "You're not allowed to do that",
  not_found: "We couldn't find that",
  invalid: "That doesn't look right, check and try again",
  too_far_apart: "Those players are too far apart on the ladder",
  not_open: "That result has already been settled",
  stale_board: "The ladder just changed, try again",
};

/**
 * A short plain-English message for showing to users. LadderError messages are
 * written for users, so they're used as-is; the per-code message is the fallback.
 */
export function ladderErrorMessage(err: unknown): string {
  if (err instanceof LadderError) return err.message.trim() || MESSAGES[err.code] || GENERIC;
  if (err instanceof ZodError) return err.issues[0]?.message ?? GENERIC;
  return GENERIC;
}
