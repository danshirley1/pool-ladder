import { confirmWindowText, playWindowText } from "@/lib/ladder/copy";
import { LADDER_RULES, type LadderRules } from "@/lib/ladder/rules";
import { formatPlayedOn } from "@/server/ladder/matches";

/** Email templates per notification_kind. Pure: no server-only imports. */

export const NOTIFICATION_KINDS = [
  "result_confirm_request",
  "result_confirm_reminder",
  "result_auto_conceded",
  "challenge_received",
  "challenge_reminder",
  "challenge_forfeited",
  "slip_warning",
  "slipped",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type TemplateContext = {
  recipientName: string;
  /** The other player in the match/challenge, if any. */
  otherName?: string | null;
  /** Match: frames from the recipient's side, and whether they won. */
  myFrames?: number | null;
  theirFrames?: number | null;
  iWon?: boolean | null;
  confirmBy?: string | null;
  playBy?: string | null;
  /** From the row's payload (e.g. slips). */
  fromPosition?: number | null;
  toPosition?: number | null;
  siteUrl?: string | null;
};

export type Email = { subject: string; text: string; html: string };

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function link(siteUrl: string | null | undefined, path: string): string | null {
  if (!siteUrl) return null;
  try {
    return new URL(path, new URL(siteUrl).origin).toString();
  } catch {
    return null;
  }
}

type Draft = { subject: string; lines: string[]; cta?: { label: string; path: string } };

function finish(d: Draft, ctx: TemplateContext): Email {
  const url = d.cta ? link(ctx.siteUrl, d.cta.path) : null;
  const greeting = `Hi ${ctx.recipientName},`;
  const sign = "Hove Park Tavern Ladder";
  const textParts = [greeting, "", ...d.lines];
  if (url && d.cta) textParts.push("", `${d.cta.label}: ${url}`);
  textParts.push("", `— ${sign}`);

  const html = [
    `<p>${escapeHtml(greeting)}</p>`,
    ...d.lines.map((l) => `<p>${escapeHtml(l)}</p>`),
    url && d.cta ? `<p><a href="${escapeHtml(url)}">${escapeHtml(d.cta.label)}</a></p>` : "",
    `<p>— ${escapeHtml(sign)}</p>`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject: d.subject, text: textParts.join("\n"), html };
}

const date = (iso: string | null | undefined) => (iso ? formatPlayedOn(iso) : null);

/** Render an email for a notification, or null for an unknown kind. */
export function renderNotification(
  kind: string,
  ctx: TemplateContext,
  rules: LadderRules = LADDER_RULES,
): Email | null {
  const other = ctx.otherName ?? "your opponent";
  const score =
    ctx.myFrames != null && ctx.theirFrames != null ? `${ctx.myFrames}–${ctx.theirFrames}` : null;
  const outcome =
    ctx.iWon == null
      ? ""
      : ctx.iWon
        ? `You won${score ? ` ${score}` : ""}.`
        : `You lost${score ? ` ${score}` : ""}.`;
  const confirmBy = date(ctx.confirmBy);
  const playBy = date(ctx.playBy);

  let d: Draft;
  switch (kind) {
    case "result_confirm_request":
      d = {
        subject: `${other} reported a result against you`,
        lines: [
          `${other} reported your match. ${outcome}`.trim(),
          `Please confirm or dispute it within ${confirmWindowText(rules.confirmDays)}${confirmBy ? ` (by ${confirmBy})` : ""}. If you don't answer in time, it counts.`,
        ],
        cta: { label: "Confirm or dispute", path: "/matches" },
      };
      break;
    case "result_confirm_reminder":
      d = {
        subject: `Reminder: confirm your result with ${other}`,
        lines: [
          `Your match with ${other} is still waiting for you. ${outcome}`.trim(),
          confirmBy
            ? `Confirm or dispute it by ${confirmBy}, or it counts as reported.`
            : "Confirm or dispute it soon, or it counts as reported.",
        ],
        cta: { label: "Confirm or dispute", path: "/matches" },
      };
      break;
    case "result_auto_conceded":
      d = {
        subject: `Your result with ${other} now counts`,
        lines: [
          `The result ${other} reported wasn't confirmed or disputed in time, so it now counts. ${outcome}`.trim(),
        ],
        cta: { label: "See the board", path: "/board" },
      };
      break;
    case "challenge_received":
      d = {
        subject: `${other} has challenged you`,
        lines: [
          `${other} has challenged you on the ladder.`,
          `Arrange a match between you${playBy ? ` and play by ${playBy}` : ` within ${playWindowText(rules.challengeResponseDays)}`}. Either of you reports the result afterwards.`,
        ],
        cta: { label: "See your challenges", path: "/matches" },
      };
      break;
    case "challenge_reminder":
      d = {
        subject: `Reminder: your challenge from ${other}`,
        lines: [
          `${other}'s challenge is still open.`,
          playBy ? `Play by ${playBy}.` : "Play it soon.",
        ],
        cta: { label: "See your challenges", path: "/matches" },
      };
      break;
    case "challenge_forfeited":
      d = {
        subject: `Your challenge with ${other} was forfeited`,
        lines: [`The challenge between you and ${other} wasn't played in time and was forfeited.`],
        cta: { label: "See the board", path: "/board" },
      };
      break;
    case "slip_warning":
      d = {
        subject: "Play a match to keep your place",
        lines: [
          "You haven't played a ladder match for a while. Play one soon to avoid slipping down the board.",
        ],
        cta: { label: "Find someone to challenge", path: "/board" },
      };
      break;
    case "slipped":
      d = {
        subject: "You've slipped down the ladder",
        lines: [
          ctx.fromPosition != null && ctx.toPosition != null
            ? `You hadn't played for a while, so you've moved from #${ctx.fromPosition} to #${ctx.toPosition}.`
            : "You hadn't played for a while, so you've slipped down the board.",
          "Play a match to start climbing again.",
        ],
        cta: { label: "See the board", path: "/board" },
      };
      break;
    default:
      return null;
  }
  return finish(d, ctx);
}
