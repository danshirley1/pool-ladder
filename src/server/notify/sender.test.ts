import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { sendDue, MAX_ATTEMPTS } = await import("./sender");
const { PermanentSendError } = await import("./transports");
type Store = import("./sender").NotifyStore;
type DueRow = import("./sender").DueRow;
type Transport = import("./transports").Transport;

const NOW = new Date("2026-11-28T18:00:00Z");

function fakeStore(over: Partial<Store> & { rows?: DueRow[] } = {}) {
  const calls = {
    handled: [] as [string, string][],
    sent: [] as string[],
    failed: [] as [string, number, string][],
  };
  const store: Store = {
    loadDue: async () => over.rows ?? [],
    loadMatches: async () => [
      {
        id: "m1",
        status: "pending",
        challenger_id: "pa",
        opponent_id: "pb",
        winner_id: "pb",
        challenger_frames: 1,
        opponent_frames: 3,
        confirm_by: "2026-12-05T23:59:59Z",
      },
      {
        id: "m-done",
        status: "confirmed",
        challenger_id: "pa",
        opponent_id: "pb",
        winner_id: "pa",
        challenger_frames: 3,
        opponent_frames: 1,
        confirm_by: "2026-12-05T23:59:59Z",
      },
    ],
    loadChallenges: async () => [
      {
        id: "c1",
        status: "open",
        challenger_id: "pb",
        opponent_id: "pa",
        play_by: "2026-12-05T23:59:59Z",
      },
      {
        id: "c-gone",
        status: "withdrawn",
        challenger_id: "pb",
        opponent_id: "pa",
        play_by: "2026-12-05T23:59:59Z",
      },
    ],
    loadPlayers: async () => [
      { id: "pa", display_name: "Amy", kind: "self", user_id: "ua" },
      { id: "pb", display_name: "Bob", kind: "self", user_id: "ub" },
      { id: "pm", display_name: "Mo", kind: "managed", user_id: null },
    ],
    getUserEmail: async (u) => ({ ok: true, email: `${u}@example.test` }),
    markHandled: async (id, _now, note) => void calls.handled.push([id, note]),
    markSent: async (id) => void calls.sent.push(id),
    markFailed: async (id, attempts, error) => void calls.failed.push([id, attempts, error]),
    ...over,
  };
  return { store, calls };
}

const row = (o: Partial<DueRow> & Pick<DueRow, "id" | "kind">): DueRow => ({
  player_id: "pa",
  match_id: null,
  challenge_id: null,
  payload: {},
  attempts: 0,
  ...o,
});

function okTransport(name: Transport["name"] = "resend") {
  const send = vi.fn(async () => {});
  return { transport: { name, send } as Transport, send };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("sendDue", () => {
  it("sends due rows with an idempotency key and marks them sent", async () => {
    const { store, calls } = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1" })],
    });
    const { transport, send } = okTransport();
    const counts = await sendDue(store, NOW, transport, { production: true });

    expect(counts).toEqual({ sent: 1, skipped: 0, failed: 0, deferred: 0 });
    expect(calls.sent).toEqual(["n1"]);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "ua@example.test", subject: "Bob has challenged you" }),
      { idempotencyKey: "notification-n1" },
    );
  });

  it("never sends the same row twice in one run", async () => {
    const r = row({ id: "n1", kind: "challenge_received", challenge_id: "c1" });
    const { store } = fakeStore({ rows: [r, r] });
    const { transport, send } = okTransport();
    expect((await sendDue(store, NOW, transport, { production: true })).sent).toBe(1);
    expect(send).toHaveBeenCalledOnce();
  });

  it("skips stale challenge and match rows and managed recipients, marking them handled", async () => {
    const { store, calls } = fakeStore({
      rows: [
        row({ id: "stale-ch", kind: "challenge_reminder", challenge_id: "c-gone" }),
        row({ id: "stale-m", kind: "result_confirm_reminder", match_id: "m-done" }),
        row({ id: "managed", kind: "challenge_received", challenge_id: "c1", player_id: "pm" }),
        row({ id: "weird", kind: "carrier_pigeon" }),
      ],
    });
    const { transport, send } = okTransport();
    const counts = await sendDue(store, NOW, transport, { production: true });

    expect(counts).toMatchObject({ sent: 0, skipped: 4, failed: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(Object.fromEntries(calls.handled)).toEqual({
      "stale-ch": "skipped: challenge_closed",
      "stale-m": "skipped: match_settled",
      managed: "skipped: no_email",
      weird: "skipped: unknown_kind",
    });
  });

  it("is disabled in production with only the console transport, touching nothing", async () => {
    const { store, calls } = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1" })],
    });
    const loadDue = vi.spyOn(store, "loadDue");
    const { transport, send } = okTransport("console");
    const counts = await sendDue(store, NOW, transport, { production: true });

    expect(counts).toEqual({ sent: 0, skipped: 0, failed: 0, deferred: 0, disabled: true });
    expect(loadDue).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(calls).toEqual({ handled: [], sent: [], failed: [] });
  });

  it("uses the console transport outside production", async () => {
    const { store, calls } = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1" })],
    });
    const { transport, send } = okTransport("console");
    expect((await sendDue(store, NOW, transport, { production: false })).sent).toBe(1);
    expect(send).toHaveBeenCalledOnce();
    expect(calls.sent).toEqual(["n1"]);
  });

  it("treats a failed email lookup as a retryable failure, not 'no email'", async () => {
    let lookups = 0;
    const flaky = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1" })],
      getUserEmail: async (u) =>
        ++lookups === 1 ? { ok: false } : { ok: true, email: `${u}@example.test` },
    });
    const { transport } = okTransport();

    const first = await sendDue(flaky.store, NOW, transport, { production: true });
    expect(first).toMatchObject({ sent: 0, skipped: 0, failed: 1 });
    expect(flaky.calls.handled).toEqual([]);
    expect(flaky.calls.failed).toEqual([["n1", 1, "email lookup failed"]]);

    const second = await sendDue(flaky.store, NOW, transport, { production: true });
    expect(second).toMatchObject({ sent: 1, failed: 0 });
  });

  it("records failures for retry, then gives up after MAX_ATTEMPTS", async () => {
    const boom = {
      name: "resend",
      send: vi.fn(async () => {
        throw new Error("Resend 500: oops");
      }),
    } as Transport;
    const early = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1", attempts: 1 })],
    });
    expect((await sendDue(early.store, NOW, boom, { production: true })).failed).toBe(1);
    expect(early.calls.failed).toEqual([["n1", 2, "Resend 500: oops"]]);
    expect(early.calls.handled).toEqual([]);

    const last = fakeStore({
      rows: [
        row({
          id: "n2",
          kind: "challenge_received",
          challenge_id: "c1",
          attempts: MAX_ATTEMPTS - 1,
        }),
      ],
    });
    await sendDue(last.store, NOW, boom, { production: true });
    expect(last.calls.failed).toEqual([]);
    expect(last.calls.handled).toEqual([["n2", "gave up: Resend 500: oops"]]);
  });

  it("gives up straight away on a permanent error", async () => {
    const bad = {
      name: "resend",
      send: vi.fn(async () => {
        throw new PermanentSendError("Resend 422: invalid to");
      }),
    } as Transport;
    const { store, calls } = fakeStore({
      rows: [row({ id: "n1", kind: "challenge_received", challenge_id: "c1" })],
    });
    await sendDue(store, NOW, bad, { production: true });
    expect(calls.handled).toEqual([["n1", "gave up: Resend 422: invalid to"]]);
  });

  it("stops starting new sends when the time budget runs out", async () => {
    let t = 0;
    const clock = () => t;
    const { store, calls } = fakeStore({
      rows: ["a", "b", "c"].map((id) =>
        row({ id, kind: "challenge_received", challenge_id: "c1" }),
      ),
    });
    const send = vi.fn(async () => {
      t += 30_000; // each send takes 30s
    });
    const counts = await sendDue(store, NOW, { name: "resend", send } as Transport, {
      production: true,
      budgetMs: 40_000,
      clock,
    });
    expect(counts).toMatchObject({ sent: 2, deferred: 1 });
    expect(calls.sent).toEqual(["a", "b"]);
  });
});
