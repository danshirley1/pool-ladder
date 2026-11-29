/** Rank chip colours: brass for 1st, silver for 2nd, bronze for 3rd, nothing below. */
export function podiumClass(position: number): string | null {
  switch (position) {
    case 1:
      return "bg-brass text-felt-dark";
    case 2:
      return "bg-silver text-felt-dark";
    case 3:
      return "bg-bronze text-felt-dark";
    default:
      return null;
  }
}

/** Text-only accent for the same ranks (for big numerals on dark backgrounds). */
export function podiumTextClass(position: number): string {
  switch (position) {
    case 1:
      return "text-brass";
    case 2:
      return "text-silver";
    case 3:
      return "text-bronze";
    default:
      return "text-cream/80";
  }
}
