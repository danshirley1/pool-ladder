import { beforeEach, describe, expect, it, vi } from "vitest";
import { deriveInviteSecret, signInvite } from "@/lib/ladder/play-invite";
import type { BoardRow } from "./board";
import type { PairChallenge } from "./play-rules";

vi.mock("server-only", () => ({}));
const { confirmInviteWith } = await import("./play");
type ConfirmStore = import("./play").ConfirmStore;

const KEY = deriveInviteSecret("test-secret");
const row = (id: string, position: number): BoardRow => ({
  playerId: id,
  displayName: id.toUpperCase(),
  position,
  managed: false,
  active: true,
  lastPlayedAt: null,
  openChallengeWith: [],
});
const rows = [row("p1", 1), row("p2", 2), row("p3", 3), row("p4", 4), row("p5", 5)];
const inviter = { kind: "player" as const, userId: "u5", playerId: "p5" };
const partner = { kind: "player" as const, userId: "u3", playerId: "p3" };

/** In-memory challenges table for the pair. */
function memoryStore() {
  const challenges: (PairChallenge & { challengerId: string; opponentId: string })[] = [];
  const insert = vi.fn(async (c: string, o: string, _rows: readonly BoardRow[], now: Date) => {
    if (challenges.some((x) => x.status === "open")) return { kind: "duplicate" as const };
    const id = `c${challenges.length + 1}`;
    challenges.push({
      id,
      status: "open",
      issuedAt: now.toISOString(),
      challengerId: c,
      opponentId: o,
    });
    return { kind: "created" as const, challengeId: id };
  });
  const store: ConfirmStore = {
    boardRows: async () => rows,
    challengesBetween: async () =>
      challenges.map(({ id, status, issuedAt }) => ({ id, status, issuedAt })),
    insert,
  };
  return { store, challenges, insert };
}

let now: number;
beforeEach(() => {
  now = 1_800_000_000_000;
});

describe("confirmInviteWith", () => {
  it("starts once, then a settled game can't be restarted with the same token", async () => {
    const { token } = signInvite({ inviterId: "p5", partnerId: "p3" }, KEY, now);
    const { store, challenges, insert } = memoryStore();

    const first = await confirmInviteWith(store, partner, token, KEY, now + 1000);
    expect(first).toMatchObject({ kind: "started", challengeId: "c1" });
    expect(challenges[0]).toMatchObject({ challengerId: "p5", opponentId: "p3" });

    // The game is played and reported (or withdrawn) inside the 10 minutes.
    challenges[0]!.status = "played";

    const again = await confirmInviteWith(store, partner, token, KEY, now + 5 * 60_000);
    expect(again).toMatchObject({ kind: "already", challengeId: "c1" });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(challenges).toHaveLength(1);
  });

  it("is idempotent while the game is still open (double confirm)", async () => {
    const { token } = signInvite({ inviterId: "p5", partnerId: "p3" }, KEY, now);
    const { store, insert } = memoryStore();
    await confirmInviteWith(store, partner, token, KEY, now + 1000);
    await expect(confirmInviteWith(store, partner, token, KEY, now + 2000)).resolves.toMatchObject({
      kind: "already",
    });
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it("rejects a forged token and a non-partner without inserting", async () => {
    const { token } = signInvite({ inviterId: "p5", partnerId: "p3" }, KEY, now);
    const { store, insert } = memoryStore();
    await expect(
      confirmInviteWith(store, partner, token, deriveInviteSecret("other"), now),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(confirmInviteWith(store, inviter, token, KEY, now)).rejects.toMatchObject({
      code: "invalid",
    });
    expect(insert).not.toHaveBeenCalled();
  });

  it("refuses an unused expired invite", async () => {
    const { token, invite } = signInvite({ inviterId: "p5", partnerId: "p3" }, KEY, now);
    const { store, insert } = memoryStore();
    await expect(confirmInviteWith(store, partner, token, KEY, invite.exp)).rejects.toMatchObject({
      code: "not_open",
      message: expect.stringMatching(/expired/),
    });
    expect(insert).not.toHaveBeenCalled();
  });
});
