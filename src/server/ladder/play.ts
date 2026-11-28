import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import {
  deriveInviteSecret,
  parseTable,
  signInvite,
  verifyInvite,
  type PlayInvite,
} from "@/lib/ladder/play-invite";
import type { Database } from "@/lib/supabase/database.types";
import type { BoardRow } from "./board";
import { insertChallenge } from "./challenges";
import { fail, LadderError } from "./errors";
import { inviteRegistry } from "./play-invites";
import { decideConfirm, playablePartners } from "./play-rules";
import { getBoardRows } from "./queries";
import type { Actor } from "./service";

type Admin = SupabaseClient<Database>;

const playerId = z.uuid("That player couldn't be found");

function secret(): Buffer {
  return deriveInviteSecret(serverEnv().SUPABASE_SECRET_KEY);
}

/** Verify the signature only (expiry handled by the caller), or null. */
function readInvite(token: string): PlayInvite | null {
  const r = verifyInvite(token, secret(), 0);
  return r.ok ? r.invite : null;
}

const nameOf = (rows: readonly BoardRow[], id: string) =>
  rows.find((r) => r.playerId === id)?.displayName ?? "the other player";

async function openChallengeBetween(
  db: Admin,
  a: string,
  b: string,
): Promise<{ id: string; issued_at: string } | null> {
  const { data, error } = await db
    .from("challenges")
    .select("id, issued_at")
    .eq("status", "open")
    .or(
      `and(challenger_id.eq.${a},opponent_id.eq.${b}),and(challenger_id.eq.${b},opponent_id.eq.${a})`,
    )
    .maybeSingle();
  fail(error);
  return data;
}

/** The inviter picks a partner: returns a signed token that expires in PROVISIONAL.playInvite.ttlMs. */
export async function createInvite(
  db: Admin,
  actor: Actor,
  rawPartnerId: string,
  rawTable: unknown,
  now = Date.now(),
): Promise<{ token: string; invite: PlayInvite }> {
  if (actor.kind !== "player")
    throw new LadderError("forbidden", "You need to be on the ladder to play");
  const partnerId = playerId.parse(rawPartnerId);
  const rows = await getBoardRows(db);
  const { partners } = playablePartners(rows, actor.playerId);
  if (!partners.some((p) => p.playerId === partnerId)) {
    throw new LadderError(
      "invalid",
      `You can't start a game with ${nameOf(rows, partnerId)} right now`,
    );
  }
  const signed = signInvite(
    { inviterId: actor.playerId, partnerId, table: parseTable(rawTable) },
    secret(),
    now,
  );
  inviteRegistry.issue(actor.playerId, signed.invite.n, signed.invite.exp, now);
  return signed;
}

export type ConfirmResult = {
  kind: "started" | "already";
  challengeId: string;
  invite: PlayInvite;
};

/** The partner confirms: creates an ordinary open challenge (no notifications), idempotently. */
export async function confirmInvite(
  db: Admin,
  actor: Actor,
  token: string,
  now = Date.now(),
): Promise<ConfirmResult> {
  if (actor.kind !== "player")
    throw new LadderError("forbidden", "You need to be on the ladder to play");
  const v = verifyInvite(token, secret(), now);
  if (!v.ok) {
    throw new LadderError(
      v.reason === "expired" ? "not_open" : "invalid",
      v.reason === "expired"
        ? "This invite has expired. Ask the other player to start again."
        : "That QR code isn't valid. Ask the other player to show it again.",
    );
  }
  const invite = v.invite;
  const rows = await getBoardRows(db);
  const open = await openChallengeBetween(db, invite.i, invite.p);
  if (!open && !inviteRegistry.isLive(invite.i, invite.n, now)) {
    throw new LadderError(
      "not_open",
      `This invite was cancelled. Ask ${nameOf(rows, invite.i)} to start again.`,
    );
  }

  const d = decideConfirm({
    rows,
    invite,
    actorPlayerId: actor.playerId,
    openChallengeBetween: open?.id ?? null,
    now,
  });
  if (d.kind === "error") throw new LadderError(d.code, d.message);
  if (d.kind === "already") return { kind: "already", challengeId: d.challengeId, invite };

  const created = await insertChallenge(db, d.challengerId, d.opponentId, rows, new Date(now), {
    notify: false, // both players are standing there
  });
  if (created.kind === "duplicate") {
    // A double confirm raced us to the insert.
    const again = await openChallengeBetween(db, invite.i, invite.p);
    if (again) return { kind: "already", challengeId: again.id, invite };
    throw new LadderError("stale_board", "Something changed, try again");
  }
  return { kind: "started", challengeId: created.challengeId, invite };
}

/** Inviter cancels, or partner declines: best-effort revoke (see play-invites.ts). */
export function revokeInvite(
  actor: Actor,
  token: string,
  as: "inviter" | "partner",
): PlayInvite | null {
  if (actor.kind !== "player") return null;
  const invite = readInvite(token);
  if (!invite) return null;
  if ((as === "inviter" ? invite.i : invite.p) !== actor.playerId) return null;
  inviteRegistry.revoke(invite.n, invite.exp);
  return invite;
}

export type InviteState = "waiting" | "confirmed" | "expired" | "cancelled";
export type InviteStatus = {
  state: InviteState;
  expiresAt: number;
  serverNow: number;
  inviterName: string;
  inviterRank: number | null;
  partnerName: string;
  partnerRank: number | null;
  /** The caller's opponent (a player id; the caller's token already contains it). */
  otherPlayerId: string;
  table: string | null;
};

/** For the inviter's polling, or a page render. Null if the token is invalid or not theirs. */
export async function inviteStatus(
  db: Admin,
  actorPlayerId: string,
  token: string,
  as: "inviter" | "partner",
  now = Date.now(),
): Promise<InviteStatus | null> {
  const invite = readInvite(token);
  if (!invite || (as === "inviter" ? invite.i : invite.p) !== actorPlayerId) return null;

  const rows = await getBoardRows(db);
  const open = await openChallengeBetween(db, invite.i, invite.p);
  const rank = (id: string) => rows.find((r) => r.playerId === id)?.position ?? null;

  let state: InviteState;
  if (open && Date.parse(open.issued_at) >= invite.iat) state = "confirmed";
  else if (!inviteRegistry.isLive(invite.i, invite.n, now)) state = "cancelled";
  else if (now >= invite.exp) state = "expired";
  else state = "waiting";

  return {
    state,
    expiresAt: invite.exp,
    serverNow: now,
    inviterName: nameOf(rows, invite.i),
    inviterRank: rank(invite.i),
    partnerName: nameOf(rows, invite.p),
    partnerRank: rank(invite.p),
    otherPlayerId: as === "inviter" ? invite.p : invite.i,
    table: invite.t ?? null,
  };
}

export type PartnerView =
  | { kind: "invalid" }
  | { kind: "own"; partnerName: string }
  | { kind: "other" }
  | { kind: "status"; status: InviteStatus };

/** What the scanning player sees on /play/confirm/[token]. */
export async function partnerView(
  db: Admin,
  actorPlayerId: string,
  token: string,
  now = Date.now(),
): Promise<PartnerView> {
  const invite = readInvite(token);
  if (!invite) return { kind: "invalid" };
  if (invite.i === actorPlayerId) {
    return { kind: "own", partnerName: nameOf(await getBoardRows(db), invite.p) };
  }
  if (invite.p !== actorPlayerId) return { kind: "other" };
  const status = await inviteStatus(db, actorPlayerId, token, "partner", now);
  return status ? { kind: "status", status } : { kind: "invalid" };
}
