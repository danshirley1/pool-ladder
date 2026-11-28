import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { decideNotification } from "./decide";
import { renderNotification, type TemplateContext } from "./templates";
import { PermanentSendError, type Transport } from "./transports";

type Admin = SupabaseClient<Database>;

export const MAX_ATTEMPTS = 5;
export const DEFAULT_BUDGET_MS = 40_000;

export type SendCounts = {
  sent: number;
  skipped: number;
  failed: number;
  /** Due rows not started because the time budget ran out. */
  deferred: number;
  /** True when sending is switched off (production without a Resend key). */
  disabled?: boolean;
};

export type DueRow = {
  id: string;
  player_id: string;
  kind: string;
  match_id: string | null;
  challenge_id: string | null;
  payload: unknown;
  attempts: number;
};
type MatchRow = {
  id: string;
  status: string;
  challenger_id: string;
  opponent_id: string;
  winner_id: string;
  challenger_frames: number;
  opponent_frames: number;
  confirm_by: string;
};
type ChallengeRow = {
  id: string;
  status: string;
  challenger_id: string;
  opponent_id: string;
  play_by: string;
};
type PlayerRow = { id: string; display_name: string; kind: string; user_id: string | null };

/** The data sendDue needs; Supabase in production, a fake in tests. */
export type NotifyStore = {
  loadDue(now: Date, limit: number): Promise<DueRow[]>;
  loadMatches(ids: string[]): Promise<MatchRow[]>;
  loadChallenges(ids: string[]): Promise<ChallengeRow[]>;
  loadPlayers(ids: string[]): Promise<PlayerRow[]>;
  /** `ok: false` = the lookup itself failed (retry later); `email: null` = no email. */
  getUserEmail(userId: string): Promise<{ ok: true; email: string | null } | { ok: false }>;
  markHandled(id: string, now: Date, note: string): Promise<void>;
  markSent(id: string, now: Date): Promise<void>;
  markFailed(id: string, attempts: number, error: string): Promise<void>;
};

export function supabaseNotifyStore(db: Admin): NotifyStore {
  const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data as T;
  };
  return {
    async loadDue(now, limit) {
      return must(
        await db
          .from("notifications")
          .select("id, player_id, kind, match_id, challenge_id, payload, attempts")
          .is("sent_at", null)
          .lte("send_after", now.toISOString())
          .order("send_after", { ascending: true })
          .limit(limit),
      ) as DueRow[];
    },
    async loadMatches(ids) {
      if (!ids.length) return [];
      return must(
        await db
          .from("matches")
          .select(
            "id, status, challenger_id, opponent_id, winner_id, challenger_frames, opponent_frames, confirm_by",
          )
          .in("id", ids),
      );
    },
    async loadChallenges(ids) {
      if (!ids.length) return [];
      return must(
        await db
          .from("challenges")
          .select("id, status, challenger_id, opponent_id, play_by")
          .in("id", ids),
      );
    },
    async loadPlayers(ids) {
      if (!ids.length) return [];
      return must(await db.from("players").select("id, display_name, kind, user_id").in("id", ids));
    },
    async getUserEmail(userId) {
      const { data, error } = await db.auth.admin.getUserById(userId);
      if (error) {
        console.error("[notify] getUserById failed", error.status ?? "", error.code ?? "");
        return { ok: false };
      }
      return { ok: true, email: data.user?.email ?? null };
    },
    async markHandled(id, now, note) {
      const { error } = await db
        .from("notifications")
        .update({ sent_at: now.toISOString(), last_error: note })
        .eq("id", id)
        .is("sent_at", null);
      if (error) console.error("[notify] couldn't mark notification handled", id, error.message);
    },
    async markSent(id, now) {
      const { error } = await db
        .from("notifications")
        .update({ sent_at: now.toISOString(), last_error: null })
        .eq("id", id);
      if (error) console.error("[notify] sent but couldn't mark sent", id, error.message);
    },
    async markFailed(id, attempts, message) {
      const { error } = await db
        .from("notifications")
        .update({ attempts, last_error: message.slice(0, 500) })
        .eq("id", id);
      if (error) console.error("[notify] couldn't record failure", id, error.message);
    },
  };
}

export type SendOptions = {
  limit?: number;
  siteUrl?: string | null;
  /** Production without Resend: the console transport would "send" and mark rows sent. */
  production?: boolean;
  budgetMs?: number;
  clock?: () => number;
};

/**
 * Send due notifications (sent_at null, send_after <= now), oldest first.
 * - Stale or undeliverable rows are marked handled (sent_at set, last_error
 *   says why) without sending.
 * - Failures stay unsent with attempts/last_error updated and are retried by
 *   the next run; after MAX_ATTEMPTS, or on a permanent error (Resend 4xx
 *   other than 429), the row is marked handled with "gave up: …".
 * - A failed email lookup is a failure (retried), never "no email".
 * - Stops starting new sends after `budgetMs`; the rest wait for the next run.
 * - In production with only the console transport, does nothing (disabled).
 *
 * Not safe to run concurrently (two runs could pick the same rows); the
 * Idempotency-Key on Resend requests stops duplicate deliveries within 24h.
 */
export async function sendDue(
  store: NotifyStore,
  now: Date,
  transport: Transport,
  {
    limit = 50,
    siteUrl,
    production = process.env.NODE_ENV === "production",
    budgetMs = DEFAULT_BUDGET_MS,
    clock = Date.now,
  }: SendOptions = {},
): Promise<SendCounts> {
  const counts: SendCounts = { sent: 0, skipped: 0, failed: 0, deferred: 0 };
  if (production && transport.name === "console") {
    console.error(
      "[notify] RESEND_API_KEY is not set in production; notifications are not being sent",
    );
    return { ...counts, disabled: true };
  }
  const started = clock();

  const rows = await store.loadDue(now, limit);
  if (!rows.length) return counts;

  const ids = <T>(xs: (T | null)[]) => [...new Set(xs.filter((x): x is T => !!x))];
  const [matches, challenges] = await Promise.all([
    store.loadMatches(ids(rows.map((r) => r.match_id))),
    store.loadChallenges(ids(rows.map((r) => r.challenge_id))),
  ]);
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const challengeById = new Map(challenges.map((c) => [c.id, c]));

  const playerIds = new Set(rows.map((r) => r.player_id));
  for (const m of matches) [m.challenger_id, m.opponent_id].forEach((id) => playerIds.add(id));
  for (const c of challenges) [c.challenger_id, c.opponent_id].forEach((id) => playerIds.add(id));
  const players = await store.loadPlayers([...playerIds]);
  const playerById = new Map(players.map((p) => [p.id, p]));

  // Successful lookups only; a failed lookup is retried next time, not cached.
  const emailByUser = new Map<string, string | null>();

  const seen = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (seen.has(row.id)) continue;
    if (clock() - started > budgetMs) {
      counts.deferred = rows.length - i;
      break;
    }
    seen.add(row.id);

    const fail = async (message: string, permanent = false) => {
      const attempts = (row.attempts ?? 0) + 1;
      if (permanent || attempts >= MAX_ATTEMPTS) {
        await store.markHandled(row.id, now, `gave up: ${message}`.slice(0, 500));
      } else {
        await store.markFailed(row.id, attempts, message);
      }
      counts.failed++;
    };

    const recipient = playerById.get(row.player_id);
    let email: string | null = null;
    if (recipient?.kind === "self" && recipient.user_id) {
      if (!emailByUser.has(recipient.user_id)) {
        const looked = await store.getUserEmail(recipient.user_id);
        if (!looked.ok) {
          await fail("email lookup failed");
          continue;
        }
        emailByUser.set(recipient.user_id, looked.email);
      }
      email = emailByUser.get(recipient.user_id) ?? null;
    }

    const match = row.match_id ? matchById.get(row.match_id) : undefined;
    const challenge = row.challenge_id ? challengeById.get(row.challenge_id) : undefined;
    const decision = decideNotification({
      kind: row.kind,
      challengeStatus: challenge?.status ?? null,
      matchStatus: match?.status ?? null,
      recipientEmail: email,
    });
    if (decision.action === "skip") {
      if (decision.reason === "unknown_kind")
        console.warn("[notify] unknown kind, skipping", row.kind);
      await store.markHandled(row.id, now, `skipped: ${decision.reason}`);
      counts.skipped++;
      continue;
    }

    const ctx: TemplateContext = { recipientName: recipient?.display_name ?? "there", siteUrl };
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
      await store.markHandled(row.id, now, "skipped: unknown_kind");
      counts.skipped++;
      continue;
    }

    try {
      await transport.send(
        { to: email!, ...rendered },
        { idempotencyKey: `notification-${row.id}` },
      );
      await store.markSent(row.id, now);
      counts.sent++;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error("[notify] send failed", row.id, row.kind, message);
      await fail(message, e instanceof PermanentSendError);
    }
  }
  return counts;
}
