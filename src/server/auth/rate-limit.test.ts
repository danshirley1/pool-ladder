import { describe, expect, it } from "vitest";
import { PROVISIONAL } from "@/lib/provisional";
import { clientIp, createMagicLinkLimiter } from "./rate-limit";

const MIN = 60_000;

function limiter() {
  let now = 1_000_000;
  const l = createMagicLinkLimiter({ clock: () => now });
  return { l, advance: (ms: number) => (now += ms) };
}

describe("magic-link limiter (documented limits)", () => {
  it("uses the provisional limits", () => {
    expect(PROVISIONAL.magicLink).toEqual({
      perEmailMinIntervalMs: 60_000,
      perEmailMax: 3,
      perIpMax: 10,
      windowMs: 15 * 60_000,
    });
  });

  it("allows the first request and blocks a second within 60s", () => {
    const { l, advance } = limiter();
    expect(l.allow({ email: "amy@example.test", ip: "1.1.1.1" })).toBe(true);
    advance(59_000);
    expect(l.allow({ email: "amy@example.test", ip: "1.1.1.1" })).toBe(false);
  });

  it("allows again after the interval", () => {
    const { l, advance } = limiter();
    l.allow({ email: "amy@example.test" });
    advance(MIN);
    expect(l.allow({ email: "amy@example.test" })).toBe(true);
  });

  it("normalises the email", () => {
    const { l } = limiter();
    l.allow({ email: "Amy@Example.test" });
    expect(l.allow({ email: "  amy@example.TEST " })).toBe(false);
  });

  it("caps an email at 3 per 15 minutes, then frees up as the window slides", () => {
    const { l, advance } = limiter();
    for (let i = 0; i < 3; i++) {
      expect(l.allow({ email: "amy@example.test" })).toBe(true);
      advance(MIN);
    }
    expect(l.allow({ email: "amy@example.test" })).toBe(false);
    advance(12 * MIN); // first hit now older than 15 minutes
    expect(l.allow({ email: "amy@example.test" })).toBe(true);
  });

  it("caps an IP at 10 per 15 minutes across different emails", () => {
    const { l } = limiter();
    for (let i = 0; i < 10; i++) {
      expect(l.allow({ email: `p${i}@example.test`, ip: "9.9.9.9" })).toBe(true);
    }
    expect(l.allow({ email: "p10@example.test", ip: "9.9.9.9" })).toBe(false);
    expect(l.allow({ email: "p10@example.test", ip: "8.8.8.8" })).toBe(true);
  });

  it("still limits by email when there's no IP", () => {
    const { l } = limiter();
    expect(l.allow({ email: "amy@example.test", ip: null })).toBe(true);
    expect(l.allow({ email: "amy@example.test", ip: null })).toBe(false);
  });

  it("doesn't count a blocked attempt", () => {
    const { l, advance } = limiter();
    l.allow({ email: "amy@example.test" });
    advance(30_000);
    expect(l.allow({ email: "amy@example.test" })).toBe(false);
    advance(30_000); // 60s after the first, allowed one
    expect(l.allow({ email: "amy@example.test" })).toBe(true);
  });
});

describe("clientIp", () => {
  const h = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

  it("uses the first X-Forwarded-For hop", () => {
    expect(clientIp(h({ "x-forwarded-for": " 203.0.113.5 , 10.0.0.1" }))).toBe("203.0.113.5");
  });

  it("falls back to X-Real-IP, then null", () => {
    expect(clientIp(h({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(h({}))).toBeNull();
    expect(clientIp(h({ "x-forwarded-for": " " }))).toBeNull();
  });
});
