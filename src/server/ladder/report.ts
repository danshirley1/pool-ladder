import { z } from "zod";

/** A played match as the service takes it. Pure (no server-only) so it's unit-testable. */
export const reportResultInput = z
  .object({
    playerAId: z.uuid(),
    playerBId: z.uuid(),
    winnerId: z.uuid(),
    playerAFrames: z.int().min(0).max(99),
    playerBFrames: z.int().min(0).max(99),
    rules: z.enum(["epa", "international"]),
    playedAt: z.coerce.date(),
  })
  .refine((v) => v.playerAId !== v.playerBId, "Pick two different players")
  .refine(
    (v) => v.winnerId === v.playerAId || v.winnerId === v.playerBId,
    "Winner must be one of the players",
  )
  .refine(
    (v) =>
      v.winnerId === v.playerAId
        ? v.playerAFrames > v.playerBFrames
        : v.playerBFrames > v.playerAFrames,
    "Winner must have more frames",
  );

export type ReportResultInput = z.infer<typeof reportResultInput>;

/** Blank → undefined (so it's "required", not 0); otherwise a number (NaN if not numeric). */
const toNumber = (v: unknown) => {
  if (v === null || v === undefined) return undefined;
  const s = String(v).trim();
  return s === "" ? undefined : Number(s);
};

const frames = (who: string) =>
  z.preprocess(
    toNumber,
    z
      .int({ error: `Enter ${who} frames as a whole number` })
      .min(0, `${who[0]!.toUpperCase()}${who.slice(1)} frames can't be negative`)
      .max(99, `${who[0]!.toUpperCase()}${who.slice(1)} frames must be 99 or fewer`),
  );

const reportForm = z.object({
  opponentId: z.uuid({ error: "Pick your opponent" }),
  winner: z.enum(["me", "opponent"], { error: "Pick who won" }),
  myFrames: frames("your"),
  opponentFrames: frames("your opponent's"),
  rules: z.enum(["epa", "international"], { error: "Pick the rules you played" }),
  playedOn: z
    .string({ error: "Pick the date you played" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date you played")
    .refine((s) => {
      const d = new Date(`${s}T12:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
    }, "Pick a real date"),
});

const FIELDS = ["opponentId", "winner", "myFrames", "opponentFrames", "rules", "playedOn"] as const;

type FormSource = { get(name: string): unknown } | Record<string, unknown>;

const read = (raw: FormSource, name: string): unknown =>
  typeof (raw as { get?: unknown }).get === "function"
    ? (raw as { get(name: string): unknown }).get(name)
    : (raw as Record<string, unknown>)[name];

/** Today's date (YYYY-MM-DD) at the bar. */
export function londonDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
}

export type ParseReportResult =
  { success: true; data: ReportResultInput } | { success: false; error: z.ZodError };

/**
 * Parse the /report form for the signed-in player (`myPlayerId`, never from the form).
 * `playedOn` is a date: stored as 12:00 UTC that day, clamped to `now` if later.
 */
export function parseReportForm(
  raw: FormSource,
  { myPlayerId, now = new Date() }: { myPlayerId: string; now?: Date },
): ParseReportResult {
  const values = Object.fromEntries(
    FIELDS.map((f) => {
      const v = read(raw, f);
      return [f, v === null || v === "" ? undefined : v];
    }),
  );
  const form = reportForm
    .refine((v) => v.playedOn <= londonDate(now), {
      message: "The match date can't be in the future",
      path: ["playedOn"],
    })
    .safeParse(values);
  if (!form.success) return { success: false, error: form.error };

  const f = form.data;
  const noon = new Date(`${f.playedOn}T12:00:00Z`);
  return reportResultInput.safeParse({
    playerAId: myPlayerId,
    playerBId: f.opponentId,
    winnerId: f.winner === "me" ? myPlayerId : f.opponentId,
    playerAFrames: f.myFrames,
    playerBFrames: f.opponentFrames,
    rules: f.rules,
    playedAt: noon > now ? now : noon,
  });
}

/**
 * Players can't report by or against an inactive player (staff still can).
 * Returns the refusal message, or null if fine.
 */
export function inactiveReportError(
  actorKind: "player" | "staff",
  players: readonly { id: string; active: boolean; isMe?: boolean }[],
): string | null {
  if (actorKind === "staff") return null;
  if (players.some((p) => p.isMe && !p.active)) {
    return "You're marked inactive. Ask staff to reactivate you first";
  }
  if (players.some((p) => !p.active)) {
    return "That player is inactive. Ask staff to reactivate them or enter the result";
  }
  return null;
}

/** `/report?opponent=<id>`: keep it only if it's one of the offered opponents. */
export function preselectOpponent(
  raw: string | string[] | undefined | null,
  opponents: readonly { playerId: string }[],
): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return null;
  return opponents.some((o) => o.playerId === v) ? v : null;
}
