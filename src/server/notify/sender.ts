import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { decideNotification } from "./decide";
import { renderNotification, type TemplateContext } from "./templates";
import type { Transport } from "./transports";

type Admin = SupabaseClient<Database>;

export type SendCounts = { sent: number; skipped: number; failed: number };

/**
 * Send due notifications (sent_at null, send_after <= now), oldest first.
 * Stale or undeliverable rows are marked handled (sent_at set, last_error says
 * why) without sending. Failures stay unsent with attempts/last_error updated,
 * so the next run retries them (no backoff yet).
 *
 * Not safe to run concurrently: two overlapping runs could pick the same rows.
 * The hourly cron doesn't overlap; claiming rows atomically needs a migration.
 */
export async function sendDue(
  db: Admin,
  now: Date,
  transport: Transport,
  { limit = 50, siteUrl }: { limit?: number; siteUrl?: string | null } = {},
): Promise<SendCounts> {
  const counts: SendCounts = { sent: 0, skipped: 0, failed: 0 };
  const { data: rows, error } = await db
    .from("notifications")
    .select("id, player_id, kind, match_id, challenge_id, payload, attempts")
    .is("sent_at", null)
    .lte("send_after", now.toISOString())
    .order("send_after", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (!rows?.length) return counts;

  const matchIds = [...new Set(rows.map((r) => r.match_id).filter((x): x is string => !!x))];
  const challengeIds = [
    ...new Set(rows.map((r) => r.challenge_id).filter((x): x is string => !!x)),
  ];
  const [matches, challenges] = await Promise.all([
    matchIds.length
      ? db
          .from("matches")
          .select(
            "id, status, challenger_id, opponent_id, winner_id, challenger_frames, opponent_frames, confirm_by",
          )
          .in("id", matchIds)
      : Promise.resolve({ data: [], error: null }),
    challengeIds.length
      ? db
          .from("challenges")
          .select("id, status, challenger_id, opponent_id, play_by")
          .in("id", challengeIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (matches.error) throw new Error(matches.error.message);
  if (challenges.error) throw new Error(challenges.error.message);
  const matchById = new Map((matches.data ?? []).map((m) => [m.id, m]));
  const challengeById = new Map((challenges.data ?? []).map((c) => [c.id, c]));

  const playerIds = new Set(rows.map((r) => r.player_id));
  for (const m of matchById.values())
    [m.challenger_id, m.opponent_id].forEach((id) => playerIds.add(id));
  for (const c of challengeById.values())
    [c.challenger_id, c.opponent_id].forEach((id) => playerIds.add(id));
  const { data: players, error: pErr } = await db
    .from("players")
    .select("id, display_name, kind, user_id")
    .in("id", [...playerIds]);
  if (pErr) throw new Error(pErr.message);
  const playerById = new Map((players ?? []).map((p) => [p.id, p]));

  // Recipient emails via the admin API; one lookup per user per run.
  const emailByUser = new Map<string, string | null>();
  async function emailFor(userId: string | null): Promise<string | null> {
    if (!userId) return null;
    if (!emailByUser.has(userId)) {
      const { data, error: uErr } = await db.auth.admin.getUserById(userId);
      if (uErr) console.error("[notify] getUserById failed", uErr.message);
      emailByUser.set(userId, data?.user?.email ?? null);
    }
    return emailByUser.get(userId) ?? null;
  }

  async function markHandled(id: string, note: string) {
    const { error: uErr } = await db
      .from("notifications")
      .update({ sent_at: now.toISOString(), last_error: note })
      .eq("id", id)
      .is("sent_at", null);
    if (uErr) console.error("[notify] couldn't mark notification handled", id, uErr.message);
  }

  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);

    const recipient = playerById.get(row.player_id);
    const match = row.match_id ? matchById.get(row.match_id) : undefined;
    const challenge = row.challenge_id ? challengeById.get(row.challenge_id) : undefined;
    const email = recipient?.kind === "self" ? await emailFor(recipient.user_id) : null;

    const decision = decideNotification({
      kind: row.kind,
      challengeStatus: challenge?.status ?? null,
      matchStatus: match?.status ?? null,
      recipientEmail: email,
    });
    if (decision.action === "skip") {
      if (decision.reason === "unknown_kind")
        console.warn("[notify] unknown kind, skipping", row.kind);
      await markHandled(row.id, `skipped: ${decision.reason}`);
      counts.skipped++;
      continue;
    }

    const ctx: TemplateContext = {
      recipientName: recipient?.display_name ?? "there",
      siteUrl,
    };
    if (match) {
      const iAmChallenger = match.challenger_id === row.player_id;
      ctx.otherName = playerById.get(
        iAmChallenger ? match.opponent_id : match.challenger_id,
      )?.display_name;
      ctx.myFrames = iAmChallenger ? match.challenger_frames : match.opponent_frames;
      ctx.theirFrames = iAmChallenger ? match.opponent_frames : match.challenger_frames;
      ctx.iWon = match.winner_id === row.player_id;
      ctx.confirmBy = match.confirm_by;
    }
    if (challenge) {
      const iAmChallenger = challenge.challenger_id === row.player_id;
      ctx.otherName = playerById.get(
        iAmChallenger ? challenge.opponent_id : challenge.challenger_id,
      )?.display_name;
      ctx.playBy = challenge.play_by;
    }
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    if (typeof payload.from_position === "number") ctx.fromPosition = payload.from_position;
    if (typeof payload.to_position === "number") ctx.toPosition = payload.to_position;

    const rendered = renderNotification(row.kind, ctx);
    if (!rendered) {
      await markHandled(row.id, "skipped: unknown_kind");
      counts.skipped++;
      continue;
    }

    try {
      await transport.send({ to: email!, ...rendered });
      const { error: uErr } = await db
        .from("notifications")
        .update({ sent_at: now.toISOString(), last_error: null })
        .eq("id", row.id);
      if (uErr) console.error("[notify] sent but couldn't mark sent", row.id, uErr.message);
      counts.sent++;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[notify] send failed", row.id, row.kind, message);
      await db
        .from("notifications")
        .update({ attempts: (row.attempts ?? 0) + 1, last_error: message.slice(0, 500) })
        .eq("id", row.id);
      counts.failed++;
    }
  }
  return counts;
}
