import { beforeEach, describe, expect, it } from "vitest";
import { adminClient, createAuthUser, wipe } from "@/test/db";
import {
  concedeExpired,
  confirmResult,
  disputeResult,
  getBoard,
  joinLadder,
  reportResult,
  voidResult,
  type Actor,
} from "./service";

const db = adminClient();
const DAY = 24 * 60 * 60 * 1000;
const staff: Actor = { kind: "staff", userId: "00000000-0000-0000-0000-000000000001" };

async function selfPlayer(name: string): Promise<Actor & { kind: "player" }> {
  const userId = await createAuthUser(db, `${name.toLowerCase()}@example.test`);
  const playerId = await joinLadder(db, { displayName: name, kind: "self", userId });
  return { kind: "player", userId, playerId };
}

async function names() {
  const { data } = await db.from("players").select("display_name").order("position");
  return data!.map((p) => p.display_name);
}

const result = (a: string, b: string, winner: string) => ({
  playerAId: a,
  playerBId: b,
  winnerId: winner,
  playerAFrames: winner === a ? 3 : 1,
  playerBFrames: winner === b ? 3 : 1,
  rules: "epa" as const,
  playedAt: new Date(Date.now() - 60_000),
});

let staffUserId: string;

beforeEach(async () => {
  await wipe();
  staffUserId = await createAuthUser(db, "staff@example.test");
  staff.userId = staffUserId;
});

describe("joinLadder", () => {
  it("adds players at the foot in order", async () => {
    await joinLadder(db, { displayName: "Ann", kind: "managed" });
    await joinLadder(db, { displayName: "Ben", kind: "managed" });
    await selfPlayer("Cat");
    expect(await names()).toEqual(["Ann", "Ben", "Cat"]);
  });
});

describe("staff-reported result", () => {
  it("applies the swap immediately and logs events", async () => {
    const ann = await joinLadder(db, { displayName: "Ann", kind: "managed" });
    await joinLadder(db, { displayName: "Ben", kind: "managed" });
    const cat = await joinLadder(db, { displayName: "Cat", kind: "managed" });

    const r = await reportResult(db, staff, result(cat, ann, cat));
    expect(r.status).toBe("confirmed");
    expect(await names()).toEqual(["Cat", "Ben", "Ann"]);

    const { data: events } = await db.from("ladder_events").select("*").eq("reason", "match");
    expect(events).toHaveLength(2);
    const { data: players } = await db.from("players").select("last_match_at").in("id", [ann, cat]);
    expect(players!.every((p) => p.last_match_at)).toBe(true);
  });

  it("rejects players more than three places apart", async () => {
    const ids = [];
    for (const n of ["A", "B", "C", "D", "E"])
      ids.push(await joinLadder(db, { displayName: n, kind: "managed" }));
    await expect(reportResult(db, staff, result(ids[4], ids[0], ids[4]))).rejects.toMatchObject({
      code: "too_far_apart",
    });
  });
});

describe("self-serve vs self-serve", () => {
  it("waits for the opponent, queues reminders, then applies on confirm", async () => {
    const ann = await selfPlayer("Ann");
    const ben = await selfPlayer("Ben");

    const r = await reportResult(db, ben, result(ben.playerId, ann.playerId, ben.playerId));
    expect(r.status).toBe("pending");
    expect(await names()).toEqual(["Ann", "Ben"]);

    const { data: queued } = await db
      .from("notifications")
      .select("kind, player_id")
      .eq("match_id", r.matchId);
    expect(queued!.map((n) => n.kind).sort()).toEqual([
      "result_confirm_reminder",
      "result_confirm_reminder",
      "result_confirm_reminder",
      "result_confirm_request",
    ]);
    expect(queued!.every((n) => n.player_id === ann.playerId)).toBe(true);

    await expect(confirmResult(db, ben, r.matchId)).rejects.toMatchObject({ code: "forbidden" });
    await confirmResult(db, ann, r.matchId);
    expect(await names()).toEqual(["Ben", "Ann"]);

    const { count } = await db
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("match_id", r.matchId);
    expect(count).toBe(0);
    await expect(confirmResult(db, ann, r.matchId)).rejects.toMatchObject({ code: "not_open" });
  });

  it("concedes after the deadline", async () => {
    const ann = await selfPlayer("Ann");
    const ben = await selfPlayer("Ben");
    await reportResult(db, ben, result(ben.playerId, ann.playerId, ben.playerId));

    expect(await concedeExpired(db, new Date(Date.now() + 6 * DAY))).toBe(0);
    expect(await concedeExpired(db, new Date(Date.now() + 8 * DAY))).toBe(1);
    expect(await names()).toEqual(["Ben", "Ann"]);
    const { data } = await db.from("notifications").select("kind").eq("player_id", ann.playerId);
    expect(data!.map((n) => n.kind)).toEqual(["result_auto_conceded"]);
  });

  it("dispute stops the clock; staff can void", async () => {
    const ann = await selfPlayer("Ann");
    const ben = await selfPlayer("Ben");
    const r = await reportResult(db, ben, result(ben.playerId, ann.playerId, ben.playerId));

    await disputeResult(db, ann, r.matchId);
    expect(await concedeExpired(db, new Date(Date.now() + 8 * DAY))).toBe(0);
    await expect(voidResult(db, ann, r.matchId)).rejects.toMatchObject({ code: "forbidden" });
    await voidResult(db, staff, r.matchId);
    expect(await names()).toEqual(["Ann", "Ben"]);
  });

  it("rejects a second report while the pair's result is pending or disputed", async () => {
    const amy = await selfPlayer("Amy");
    const bob = await selfPlayer("Bob");
    const waiting = "A result for these two players is already waiting to be confirmed";

    const first = await reportResult(db, bob, result(bob.playerId, amy.playerId, bob.playerId));
    expect(first.status).toBe("pending");

    // Same reporter resubmits, and the opponent reports the other way round.
    await expect(
      reportResult(db, bob, result(bob.playerId, amy.playerId, bob.playerId)),
    ).rejects.toMatchObject({ code: "invalid", message: waiting });
    await expect(
      reportResult(db, amy, result(amy.playerId, bob.playerId, amy.playerId)),
    ).rejects.toMatchObject({ code: "invalid", message: waiting });

    await disputeResult(db, amy, first.matchId);
    await expect(
      reportResult(db, staff, result(amy.playerId, bob.playerId, amy.playerId)),
    ).rejects.toMatchObject({ code: "invalid", message: waiting });

    // Once settled, a new result for the pair is allowed.
    await voidResult(db, staff, first.matchId);
    await expect(
      reportResult(db, bob, result(bob.playerId, amy.playerId, bob.playerId)),
    ).resolves.toMatchObject({ status: "pending" });

    const { data: matches } = await db.from("matches").select("status");
    expect(matches!.map((m) => m.status).sort()).toEqual(["pending", "void"]);
  });

  it("players can't report other people's matches", async () => {
    const ann = await selfPlayer("Ann");
    const ben = await selfPlayer("Ben");
    const cat = await selfPlayer("Cat");
    await expect(
      reportResult(db, cat, result(ben.playerId, ann.playerId, ben.playerId)),
    ).rejects.toMatchObject({
      code: "forbidden",
    });
  });
});

describe("staff who also play", () => {
  it("can't report, confirm or void a match they play in", async () => {
    const own = "Staff can't enter or settle a result for a match they play in";
    const amy = await selfPlayer("Amy");
    // The staff user also joins as a player.
    const staffPlayer = await joinLadder(db, {
      displayName: "Sam",
      kind: "self",
      userId: staffUserId,
    });

    await expect(
      reportResult(db, staff, result(staffPlayer, amy.playerId, staffPlayer)),
    ).rejects.toMatchObject({ code: "forbidden", message: own });

    // Amy reports against the staff member; staff can't confirm or void it.
    const pending = await reportResult(db, amy, result(amy.playerId, staffPlayer, amy.playerId));
    await expect(confirmResult(db, staff, pending.matchId)).rejects.toMatchObject({
      code: "forbidden",
      message: own,
    });
    await expect(voidResult(db, staff, pending.matchId)).rejects.toMatchObject({
      code: "forbidden",
      message: own,
    });
  });

  it("can still settle other people's matches", async () => {
    await joinLadder(db, { displayName: "Sam", kind: "self", userId: staffUserId });
    const ann = await joinLadder(db, { displayName: "Ann", kind: "managed" });
    const ben = await joinLadder(db, { displayName: "Ben", kind: "managed" });
    await expect(reportResult(db, staff, result(ben, ann, ben))).resolves.toMatchObject({
      status: "confirmed",
    });
  });
});

describe("self-serve vs managed", () => {
  it("does not auto-concede; staff confirm", async () => {
    await joinLadder(db, { displayName: "Ann", kind: "managed" });
    const ben = await selfPlayer("Ben");
    const [annId] = await getBoard(db);
    const r = await reportResult(db, ben, result(ben.playerId, annId, ben.playerId));

    expect(await concedeExpired(db, new Date(Date.now() + 8 * DAY))).toBe(0);
    await confirmResult(db, staff, r.matchId);
    expect(await names()).toEqual(["Ben", "Ann"]);
  });
});

describe("concurrency", () => {
  it("keeps positions contiguous under parallel results", async () => {
    const ids = [];
    for (const n of ["A", "B", "C", "D", "E", "F"])
      ids.push(await joinLadder(db, { displayName: n, kind: "managed" }));
    await Promise.all([
      reportResult(db, staff, result(ids[1], ids[0], ids[1])),
      reportResult(db, staff, result(ids[3], ids[2], ids[3])),
      reportResult(db, staff, result(ids[5], ids[4], ids[5])),
    ]);
    const { data } = await db.from("players").select("position").order("position");
    expect(data!.map((p) => p.position)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(await names()).toEqual(["B", "A", "D", "C", "F", "E"]);
  });
});
