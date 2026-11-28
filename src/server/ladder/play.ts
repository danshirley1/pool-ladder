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
import {
  decideConfirm,
  deriveInviteState,
  inviteUsage,
  playablePartners,
  type InviteState,
  type PairChallenge,
} from "./play-rules";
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

/** Recent challenges between two players, any status, newest first. */
async function challengesBetween(db: Admin, a: string, b: string): Promise<PairChallenge[]> {
  const { data, error } = await db
    .from("challenges")
    .select("id, status, issued_at")
    .or(
      `and(challenger_id.eq.${a},opponent_id.eq.${b}),and(challenger_id.eq.${b},opponent_id.eq.${a})`,
    )
    .order("issued_at", { ascending: false })
    .limit(50);
  fail(error);
  return (data ?? []).map((c) => ({ id: c.id, status: c.status, issuedAt: c.issued_at }));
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
/** What confirmInvite needs; Supabase in production, a fake in tests. */
export type ConfirmStore = {
  boardRows(): Promise<BoardRow[]>;
  challengesBetween(a: string, b: string): Promise<PairChallenge[]>;
  insert(
    challengerId: string,
    opponentId: string,
    rows: readonly BoardRow[],
    now: Date,
  ): Promise<{ kind: "created"; challengeId: string } | { kind: "duplicate" }>;
};

function supabaseConfirmStore(db: Admin): ConfirmStore {
  return {
    boardRows: () => getBoardRows(db),
    challengesBetween: (a, b) => challengesBetween(db, a, b),
    // No notifications: both players are standing there.
    insert: (c, o, rows, now) => insertChallenge(db, c, o, rows, now, { notify: false }),
  };
}

/** The partner confirms: creates an ordinary open challenge, at most once per invite. */
export async function confirmInvite(
  db: Admin,
  actor: Actor,
  token: string,
  now = Date.now(),
): Promise<ConfirmResult> {
  return confirmInviteWith(supabaseConfirmStore(db), actor, token, secret(), now);
}

export async function confirmInviteWith(
  store: ConfirmStore,
  actor: Actor,
  token: string,
  key: Buffer,
  now = Date.now(),
): Promise<ConfirmResult> {
  if (actor.kind !== "player") {
    throw new LadderError("forbidden", "You need to be on the ladder to play");
  }
  // Signature first; expiry is decided below, after "already used" (a rescan of a
  // finished game should say so, not "expired").
  const v = verifyInvite(token, key, 0);
  if (!v.ok) {
    throw new LadderError(
      "invalid",
      "That QR code isn't valid. Ask the other player to show it again.",
    );
  }
  const invite = v.invite;
  const [rows, pair] = await Promise.all([
    store.boardRows(),
    store.challengesBetween(invite.i, invite.p),
  ]);
  const usage = inviteUsage(pair, invite);
  if (!usage.used && !usage.openId && !inviteRegistry.isLive(invite.i, invite.n, now)) {
    throw new LadderError(
      "not_open",
      `This invite was cancelled. Ask ${nameOf(rows, invite.i)} to start again.`,
    );
  }

  const d = decideConfirm({ rows, invite, actorPlayerId: actor.playerId, usage, now });
  if (d.kind === "error") throw new LadderError(d.code, d.message);
  if (d.kind === "already") return { kind: "already", challengeId: d.challengeId, invite };

  const created = await store.insert(d.challengerId, d.opponentId, rows, new Date(now));
  if (created.kind === "duplicate") {
    // A double confirm raced us to the insert.
    const again = inviteUsage(await store.challengesBetween(invite.i, invite.p), invite);
    const id = again.used?.id ?? again.openId;
    if (id) return { kind: "already", challengeId: id, invite };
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

export type { InviteState } from "./play-rules";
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

  const [rows, pair] = await Promise.all([
    getBoardRows(db),
    challengesBetween(db, invite.i, invite.p),
  ]);
  const rank = (id: string) => rows.find((r) => r.playerId === id)?.position ?? null;
  // Same rule as confirm: any challenge since the invite means it's been used.
  const state: InviteState = deriveInviteState({
    usage: inviteUsage(pair, invite),
    live: inviteRegistry.isLive(invite.i, invite.n, now),
    now,
    exp: invite.exp,
  });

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
