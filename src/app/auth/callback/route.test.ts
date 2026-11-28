import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const exchange = vi.fn();
let siteUrl: string | undefined;
vi.mock("@/lib/supabase/server", () => ({
  createUserClient: async () => ({ auth: { exchangeCodeForSession: exchange } }),
}));
vi.mock("@/lib/env", () => ({ publicEnv: () => ({ NEXT_PUBLIC_SITE_URL: siteUrl }) }));

const { GET } = await import("./route");

const call = (query: string, host = "127.0.0.1:3000") =>
  GET(new NextRequest(`http://${host}/auth/callback${query}`, { headers: { host } }));

beforeEach(() => {
  exchange.mockReset();
  siteUrl = undefined;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /auth/callback", () => {
  it("sends you back to login without a code", async () => {
    const res = await call("");
    expect(res.headers.get("location")).toBe("http://127.0.0.1:3000/login?error=1");
    expect(exchange).not.toHaveBeenCalled();
  });

  it("sends you back to login when the exchange fails, without logging the code", async () => {
    exchange.mockResolvedValue({ error: { status: 400, code: "bad_code" } });
    const res = await call("?code=SECRETCODE");
    expect(res.headers.get("location")).toBe("http://127.0.0.1:3000/login?error=1");
    const logged = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls
      .flat()
      .join(" ");
    expect(logged).toContain("bad_code");
    expect(logged).not.toContain("SECRETCODE");
  });

  it("goes to a safe next path on success", async () => {
    exchange.mockResolvedValue({ error: null });
    const res = await call("?code=c&next=%2Fmatches%3Ftab%3D1");
    expect(exchange).toHaveBeenCalledWith("c");
    expect(res.headers.get("location")).toBe("http://127.0.0.1:3000/matches?tab=1");
  });

  it.each(["//evil.example", "https://evil.example", "/\\evil.example", ""])(
    "goes home instead of an unsafe next (%j)",
    async (next) => {
      exchange.mockResolvedValue({ error: null });
      const res = await call(`?code=c&next=${encodeURIComponent(next)}`);
      expect(res.headers.get("location")).toBe("http://127.0.0.1:3000/");
    },
  );

  it("builds redirects from NEXT_PUBLIC_SITE_URL, not a forged Host", async () => {
    siteUrl = "https://ladder.example.com";
    exchange.mockResolvedValue({ error: null });
    const res = await call("?code=c&next=/report", "evil.example");
    expect(res.headers.get("location")).toBe("https://ladder.example.com/report");
  });

  it("ignores a non-local Host when no site URL is set", async () => {
    const res = await call("", "evil.example");
    expect(res.headers.get("location")).toBe("http://127.0.0.1:3000/login?error=1");
  });
});
