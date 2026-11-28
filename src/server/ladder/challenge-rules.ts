import { challengeGapText } from "@/lib/ladder/copy";
import { LADDER_RULES } from "@/lib/ladder/rules";
import { WINDOW_RULES, type WindowRules } from "@/lib/provisional";
import { challengeableFor, type BoardRow } from "./board";
import type { LadderErrorCode } from "./errors";
import { londonDate } from "./report";

/** Challenge eligibility and dates. Pure: no server-only imports. */

export type Eligibility = { ok: true } | { ok: false; code: LadderErrorCode; message: string };

/**
 * Can `challengerId` challenge `opponentId`? Reasons are checked most-specific
 * first; the final say is challengeableFor, so the UI and the service agree.
 */
export function challengeEligibility(
  rows: readonly BoardRow[],
  challengerId: string,
  opponentId: string,
  maxGap: number = LADDER_RULES.maxChallengeGap,
  rules: WindowRules = WINDOW_RULES,
): Eligibility {
  const me = rows.find((r) => r.playerId === challengerId);
  const them = rows.find((r) => r.playerId === opponentId);
  const no = (code: LadderErrorCode, message: string): Eligibility => ({
    ok: false,
    code,
    message,
  });

  if (!me) return no("forbidden", "You need to be on the ladder to challenge anyone");
  if (challengerId === opponentId) return no("invalid", "You can't challenge yourself");
  if (!them) return no("not_found", "That player isn't on the ladder");
  if (!me.active)
    return no("forbidden", "You're marked inactive. Ask staff to reactivate you first");
  if (!them.active) return no("invalid", `${them.displayName} isn't active at the moment`);
  if (me.openChallengeWith.includes(opponentId) || them.openChallengeWith.includes(challengerId)) {
    return no("invalid", `You already have an open challenge with ${them.displayName}`);
  }
  if (!rules.allowChallengeWhenTargetHasOpenChallenge && them.openChallengeWith.length > 0) {
    return no("invalid", `${them.displayName} already has an open challenge`);
  }
  if (!challengeableFor(rows, challengerId, maxGap, rules).has(opponentId)) {
    return no("too_far_apart", `You can only challenge players ${challengeGapText(maxGap)}`);
  }
  return { ok: true };
}

/** Offset of Europe/London from UTC at `utcMs`, in ms (0 in winter, 3600000 in summer). */
function londonOffsetMs(utcMs: number): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The UTC instant of a London wall-clock time on a YYYY-MM-DD date. */
export function londonWallTime(date: string, hh: number, mm = 0, ss = 0, ms = 0): Date {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d, hh, mm, ss, ms);
  let utc = guess - londonOffsetMs(guess);
  // Re-check once in case the guess sat on the other side of a clock change.
  utc = guess - londonOffsetMs(utc);
  return new Date(utc);
}

/** YYYY-MM-DD plus n calendar days. */
export function addCalendarDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const REMINDER_HOUR = 10;

/**
 * Dates for a challenge issued at `now`: play by the end of the London day
 * `responseDays` after today; reminders at 10:00 London on each reminder day
 * that falls before the deadline (and after now).
 */
export function challengeDates(
  now: Date,
  responseDays: number = LADDER_RULES.challengeResponseDays,
  reminderDays: readonly number[] = LADDER_RULES.challengeReminderDays,
): { playBy: Date; reminders: Date[] } {
  const today = londonDate(now);
  const playBy = londonWallTime(addCalendarDays(today, responseDays), 23, 59, 59, 999);
  const reminders = reminderDays
    .map((d) => londonWallTime(addCalendarDays(today, d), REMINDER_HOUR))
    .filter((r) => r > now && r < playBy);
  return { playBy, reminders };
}
