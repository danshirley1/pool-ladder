import { describe, expect, it } from "vitest";
import { DEV_FALLBACK_ORIGIN, redirectOrigin } from "./redirect-origin";

describe("redirectOrigin", () => {
  it("uses NEXT_PUBLIC_SITE_URL when set, ignoring the host", () => {
    expect(redirectOrigin({ siteUrl: "https://ladder.example.com", host: "evil.example" })).toBe(
      "https://ladder.example.com",
    );
  });

  it("uses only the origin of the site URL", () => {
    expect(redirectOrigin({ siteUrl: "https://ladder.example.com/some/path?x=1" })).toBe(
      "https://ladder.example.com",
    );
  });

  it.each([
    ["localhost:3000", "http://localhost:3000"],
    ["127.0.0.1:3000", "http://127.0.0.1:3000"],
    ["localhost", "http://localhost"],
    ["LOCALHOST:3001", "http://localhost:3001"],
  ])("allows local host %s in dev", (host, expected) => {
    expect(redirectOrigin({ host })).toBe(expected);
  });

  it.each([
    "evil.example",
    "evil.example:3000",
    "localhost.evil.example",
    "127.0.0.1.evil.example",
    "localhost@evil.example",
    "localhost:3000/@evil.example",
    "localhost:3000#@evil.example",
    "",
  ])("ignores forged/non-local host %j", (host) => {
    expect(redirectOrigin({ host })).toBe(DEV_FALLBACK_ORIGIN);
  });

  it("falls back to the dev origin with nothing set", () => {
    expect(redirectOrigin({})).toBe(DEV_FALLBACK_ORIGIN);
    expect(redirectOrigin({ siteUrl: null, host: null })).toBe(DEV_FALLBACK_ORIGIN);
  });

  it("ignores an invalid site URL", () => {
    expect(redirectOrigin({ siteUrl: "not a url", host: "localhost:3000" })).toBe(
      "http://localhost:3000",
    );
  });
});
