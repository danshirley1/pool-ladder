import { NOTIFICATION_KINDS } from "./templates";

/** Should a due notification be sent? Pure. */

export type Decision =
  | { action: "send" }
  | { action: "skip"; reason: "unknown_kind" | "challenge_closed" | "match_settled" | "no_email" };

/** Kinds that only make sense while their challenge is still open. */
const NEEDS_OPEN_CHALLENGE = new Set(["challenge_received", "challenge_reminder"]);
/** Kinds that only make sense while their match is still pending. */
const NEEDS_PENDING_MATCH = new Set(["result_confirm_request", "result_confirm_reminder"]);

export function decideNotification(input: {
  kind: string;
  challengeStatus?: string | null;
  matchStatus?: string | null;
  recipientEmail?: string | null;
}): Decision {
  if (!(NOTIFICATION_KINDS as readonly string[]).includes(input.kind)) {
    return { action: "skip", reason: "unknown_kind" };
  }
  // A withdrawn/played/forfeited challenge makes its reminders stale. (A
  // challenge_forfeited notice is about a closed challenge, so it still goes.)
  if (NEEDS_OPEN_CHALLENGE.has(input.kind) && input.challengeStatus !== "open") {
    return { action: "skip", reason: "challenge_closed" };
  }
  // Likewise a confirmed/disputed/void match; result_auto_conceded still goes.
  if (NEEDS_PENDING_MATCH.has(input.kind) && input.matchStatus !== "pending") {
    return { action: "skip", reason: "match_settled" };
  }
  // Managed players have no login, so no email.
  if (!input.recipientEmail) return { action: "skip", reason: "no_email" };
  return { action: "send" };
}
