import { describe, expect, it } from "vitest";
import { deadlineText } from "./matches";
import { toQueueRows, type QueueRaw } from "./queue";

const NOW = new Date("2026-11-28T18:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (d: number) => new Date(NOW.getTime() + d * DAY).toISOString();

let n = 0;
const raw = (o: Partial<QueueRaw> = {}): QueueRaw => ({
  id: `m${++n}`,
  status: "pending",
  createdAt: iso(-1),
  playedAt: iso(-1),
  confirmBy: iso(6),
  winnerId: "c",
  challengerId: "c",
  opponentId: "o",
  challengerFrames: 3,
  opponentFrames: 1,
  challengerName: "Cat",
  opponentName: "Oli",
  ...o,
});

describe("toQueueRows", () => {
  it("orders oldest report first", () => {
    const newer = raw({ createdAt: iso(-1) });
    const oldest = raw({ createdAt: iso(-5) });
    const middle = raw({ createdAt: iso(-3), status: "disputed" });
    expect(toQueueRows([newer, oldest, middle], NOW).map((r) => r.matchId)).toEqual([
      oldest.id,
      middle.id,
      newer.id,
    ]);
  });

  it("labels pending and disputed differently", () => {
    const [p, d] = toQueueRows(
      [raw({ createdAt: iso(-2) }), raw({ status: "disputed", createdAt: iso(-1) })],
      NOW,
    );
    expect(p).toMatchObject({ status: "pending", statusLabel: "Waiting for confirmation" });
    expect(d).toMatchObject({ status: "disputed", statusLabel: "Disputed", deadline: null });
  });

  it("reuses the London deadline text for pending results", () => {
    for (const confirmBy of [iso(3), iso(1), "2026-11-28T23:30:00Z", iso(-1)]) {
      const [row] = toQueueRows([raw({ confirmBy })], NOW);
      expect(row!.deadline).toBe(deadlineText(confirmBy, NOW));
    }
    expect(toQueueRows([raw({ confirmBy: iso(-1) })], NOW)[0]!.deadline).toBe("overdue");
  });

  it("shows winner first with their frames", () => {
    const [row] = toQueueRows(
      [raw({ winnerId: "o", challengerFrames: 2, opponentFrames: 5 })],
      NOW,
    );
    expect(row).toMatchObject({ winnerName: "Oli", loserName: "Cat", score: "5–2" });
  });

  it("formats played and reported dates", () => {
    const [row] = toQueueRows(
      [raw({ playedAt: "2026-11-26T12:00:00Z", createdAt: "2026-11-27T20:00:00Z" })],
      NOW,
    );
    expect(row).toMatchObject({ playedOn: "Thu 26 Nov", reportedOn: "Fri 27 Nov" });
  });

  it("doesn't mutate its input", () => {
    const input = [raw({ createdAt: iso(-1) }), raw({ createdAt: iso(-3) })];
    const ids = input.map((r) => r.id);
    toQueueRows(input, NOW);
    expect(input.map((r) => r.id)).toEqual(ids);
  });
});
