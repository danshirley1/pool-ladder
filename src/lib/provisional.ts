/**
 * Provisional product decisions, pending Dan (see docs/OPEN_QUESTIONS.md).
 * Every flag lives here and nowhere else; flip one to change the behaviour.
 */
export const PROVISIONAL = {
  /**
   * #8: do inactive players count as places in the challenge window?
   * false = skip them; the window is the next `maxChallengeGap` *active* rungs.
   * true  = old behaviour: they occupy a place and the window doesn't widen.
   */
  inactiveCountInChallengeWindow: false,

  /**
   * #9: can a player who already has an open challenge (with anyone) be
   * challenged by a third player? false = no. A challenger who has an open
   * challenge elsewhere may still challenge someone who is free.
   */
  allowChallengeWhenTargetHasOpenChallenge: false,

  /** #15: public /results hides names and scores on disputed results. */
  publicResultsRedactDisputed: true,

  /** #16: app-level magic-link throttle (in-memory; no migration). */
  magicLink: {
    /** Minimum gap between links to the same email. */
    perEmailMinIntervalMs: 60_000,
    /** Max links per email per window. */
    perEmailMax: 3,
    /** Max links per IP per window. */
    perIpMax: 10,
    windowMs: 15 * 60_000,
  },

  /**
   * #17: QR play invite lifetime. Dan asked for 10 minutes. Invites are
   * stateless signed tokens (no migration); cancel is best-effort in memory.
   */
  playInvite: {
    ttlMs: 10 * 60_000,
  },
} as const;

/** The challenge-window decisions, as overridable options for pure helpers and tests. */
export type WindowRules = {
  inactiveCountInChallengeWindow: boolean;
  allowChallengeWhenTargetHasOpenChallenge: boolean;
};

export const WINDOW_RULES: WindowRules = {
  inactiveCountInChallengeWindow: PROVISIONAL.inactiveCountInChallengeWindow,
  allowChallengeWhenTargetHasOpenChallenge: PROVISIONAL.allowChallengeWhenTargetHasOpenChallenge,
};

export type MagicLinkLimits = {
  perEmailMinIntervalMs: number;
  perEmailMax: number;
  perIpMax: number;
  windowMs: number;
};
