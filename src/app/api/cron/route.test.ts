import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/env", () => ({
  notifyEnv: () => ({}),
  publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: undefined }),
}));
const concedeExpired = vi.fn();
const takeSnapshot = vi.fn();
const sendDue = vi.fn();
vi.mock("@/server/ladder/service", () => ({
  concedeExpired: (...a: unknown[]) => concedeExpired(...a),
}));
vi.mock("@/server/ladder/snapshots", () => ({
  supabaseSnapshotStore: () => ({}),
  takeSnapshot: (...a: unknown[]) => takeSnapshot(...a),
}));
vi.mock("@/server/notify/sender", () => ({
  supabaseNotifyStore: () => ({}),
  sendDue: (...a: unknown[]) => sendDue(...a),
}));

const { GET } = await import("./route");

const call = (auth?: string) =>
  GET(
    new NextRequest("http://127.0.0.1:3000/api/cron", {
      headers: auth ? { authorization: auth } : {},
    }),
  );

const SECRET = "s3cret-value";

beforeEach(() => {
  process.env.CRON_SECRET = SECRET;
  concedeExpired.mockResolvedValue(2);
  takeSnapshot.mockResolvedValue({ date: "2026-11-28", inserted: 6 });
  sendDue.mockResolvedValue({ sent: 1, skipped: 0, failed: 0, deferred: 0 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  delete process.env.CRON_SECRET;
  vi.clearAllMocks();
});

describe("GET /api/cron", () => {
  it("401s when CRON_SECRET isn't configured, even with a header", async () => {
    delete process.env.CRON_SECRET;
    const res = await call("Bearer anything");
    expect(res.status).toBe(401);
    expect(concedeExpired).not.toHaveBeenCalled();
  });

  it.each([
    ["no header", undefined],
    ["wrong secret, same length", `Bearer ${"x".repeat(SECRET.length)}`],
    ["wrong length", "Bearer short"],
    ["missing Bearer prefix", SECRET],
  ])("401s with %s", async (_label, auth) => {
    const res = await call(auth);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorised" });
    expect(concedeExpired).not.toHaveBeenCalled();
  });

  it("runs every step and reports results", async () => {
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      conceded: { ok: true, result: 2 },
      snapshot: { ok: true, result: { date: "2026-11-28", inserted: 6 } },
      notifications: { ok: true, result: { sent: 1, skipped: 0, failed: 0, deferred: 0 } },
    });
  });

  it("keeps going when one step throws, and never logs the secret", async () => {
    concedeExpired.mockRejectedValue(new Error("db down"));
    const res = await call(`Bearer ${SECRET}`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.conceded).toEqual({ ok: false, error: true });
    expect(body.snapshot.ok).toBe(true);
    expect(body.notifications.ok).toBe(true);
    expect(takeSnapshot).toHaveBeenCalledOnce();
    expect(sendDue).toHaveBeenCalledOnce();
    const logged = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls
      .flat()
      .join(" ");
    expect(logged).toContain("db down");
    expect(logged).not.toContain(SECRET);
  });

  it("passes a disabled sender result through", async () => {
    sendDue.mockResolvedValue({ sent: 0, skipped: 0, failed: 0, deferred: 0, disabled: true });
    const body = await (await call(`Bearer ${SECRET}`)).json();
    expect(body.notifications).toEqual({
      ok: true,
      result: { sent: 0, skipped: 0, failed: 0, deferred: 0, disabled: true },
    });
  });
});
