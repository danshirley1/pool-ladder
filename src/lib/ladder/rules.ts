/**
 * Ladder rule parameters. Values marked TBC are placeholders until the bar
 * confirms them; change them here only.
 */
export const LADDER_RULES = {
  /** Challenge anyone up to this many places above you. */
  maxChallengeGap: 3,
  /** Challenged player must play within this many days or forfeit (TBC). */
  challengeResponseDays: 7,
  /** Days before reminders about an open challenge (TBC). */
  challengeReminderDays: [3, 6],
  /** Opponent has this many days to confirm/dispute a reported result before it concedes. */
  confirmDays: 7,
  /** Days after reporting when the opponent gets a reminder (TBC). */
  confirmReminderDays: [2, 5, 6],
  inactivity: {
    /** Days without a resolved match before the first slip (TBC). */
    graceDays: 14,
    /** After the first slip, slip again every this many days (TBC). */
    periodDays: 7,
    /** Places the #1 player drops per slip; lower ranks drop fewer (TBC). */
    maxSlip: 3,
    /** Days before a slip when the player gets a warning (TBC). */
    warningDays: 3,
  },
  /** "Most improved" baseline looks back this many days before cycle start (TBC). */
  improvementLookbackDays: 28,
} as const;

export type LadderRules = typeof LADDER_RULES;
