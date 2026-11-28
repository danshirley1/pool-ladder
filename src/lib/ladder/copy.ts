/** Phrases built from LADDER_RULES so site copy never hardcodes rule numbers. Pure. */

const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

/** 0–10 as words, otherwise digits. */
export function numberWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n <= 10 ? WORDS[n]! : String(n);
}

/** "up to three places above you" / "one place above you". */
export function challengeGapText(n: number): string {
  if (n === 1) return "one place above you";
  return `up to ${numberWord(n)} places above you`;
}

/** "7 days" / "1 day". */
export function confirmWindowText(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/**
 * "7 days" for the challenge play-by window. Same wording as confirmWindowText
 * today, kept separate so changing one rule's copy can't silently change the other.
 */
export function playWindowText(days: number): string {
  return confirmWindowText(days);
}

/** The public join link: the site's origin + /join, or null if unset/invalid. */
export function joinUrl(siteUrl: string | null | undefined): string | null {
  if (!siteUrl) return null;
  try {
    const url = new URL(siteUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.origin}/join`;
  } catch {
    return null;
  }
}
