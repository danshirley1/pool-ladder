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

export const ALREADY_ON_LADDER = "You're already on the ladder";

/**
 * Turn a Supabase/Postgres error into a thrown error. Known ladder failures
 * become LadderErrors with friendly per-code text; the raw DB message is kept
 * only as `cause` (for logs), never as the user-facing message. Anything else
 * stays a plain Error, which ladderErrorMessage shows as the generic message.
 */
export function fail(error: { message: string; code?: string } | null | undefined): void {
  if (!error) return;
  const known: [string, LadderErrorCode][] = [
    ["stale_board", "stale_board"],
    ["match_not_open", "not_open"],
    ["match_not_found", "not_found"],
  ];
  for (const [marker, code] of known) {
    if (error.message.includes(marker)) {
      throw Object.assign(new LadderError(code, MESSAGES[code]), { cause: error });
    }
  }
  throw new Error(error.message, { cause: error });
}

/** True for a Postgres unique-violation (23505), optionally on a given column/constraint. */
export function isUniqueViolation(
  error: { message?: string; code?: string } | null | undefined,
  hint?: string,
): boolean {
  if (!error || error.code !== "23505") return false;
  return hint ? (error.message ?? "").includes(hint) : true;
}
