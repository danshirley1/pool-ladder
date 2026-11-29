import { describe, expect, it } from "vitest";
import { NOTIFICATION_KINDS, renderNotification, type TemplateContext } from "./templates";

const SITE = "https://ladder.example.com";
const base: TemplateContext = {
  recipientName: "Amy",
  otherName: "Bob",
  myFrames: 1,
  theirFrames: 3,
  iWon: false,
  confirmBy: "2026-12-05T23:59:59Z",
  playBy: "2026-12-05T23:59:59Z",
  fromPosition: 3,
  toPosition: 5,
};

const CTA_PATH: Record<string, string> = {
  result_confirm_request: "/matches",
  result_confirm_reminder: "/matches",
  result_auto_conceded: "/board",
  challenge_received: "/matches",
  challenge_reminder: "/matches",
  challenge_forfeited: "/board",
  slip_warning: "/board",
  slipped: "/board",
};

describe("renderNotification", () => {
  it.each(NOTIFICATION_KINDS)("renders %s with a link when SITE_URL is set", (kind) => {
    const email = renderNotification(kind, { ...base, siteUrl: SITE })!;
    expect(email.subject.length).toBeGreaterThan(5);
    expect(email.text).toMatch(/^Hi Amy,/);
    expect(email.text).toContain(new URL(CTA_PATH[kind]!, SITE).toString());
    expect(email.html).toContain(`href="${new URL(CTA_PATH[kind]!, SITE).toString()}"`);
  });

  it.each(NOTIFICATION_KINDS)("renders %s without links when SITE_URL is unset", (kind) => {
    const email = renderNotification(kind, base)!;
    expect(email.text).not.toMatch(/https?:\/\//);
    expect(email.html).not.toContain("href=");
  });

  it("returns null for an unknown kind", () => {
    expect(renderNotification("carrier_pigeon", base)).toBeNull();
  });

  it("uses names, my-side score, London dates and rule numbers", () => {
    const req = renderNotification("result_confirm_request", base)!;
    expect(req.subject).toBe("Bob reported a result against you");
    expect(req.text).toContain("You lost 1–3.");
    expect(req.text).toContain("within 7 days (by Sat 5 Dec)");

    const ch = renderNotification("challenge_received", base)!;
    expect(ch.subject).toBe("Bob has challenged you");
    expect(ch.text).toContain("play by Sat 5 Dec");

    const slipped = renderNotification("slipped", base)!;
    expect(slipped.text).toContain("from #3 to #5");
  });

  it("falls back to the rule window when there's no play-by date", () => {
    const ch = renderNotification("challenge_received", { ...base, playBy: null })!;
    expect(ch.text).toContain("within 7 days");
  });

  it("escapes names in HTML", () => {
    const email = renderNotification("challenge_received", {
      ...base,
      otherName: "<b>Bob</b> & co",
    })!;
    expect(email.html).toContain("&lt;b&gt;Bob&lt;/b&gt; &amp; co");
    expect(email.html).not.toContain("<b>Bob</b>");
  });

  it("ignores a bad SITE_URL instead of linking to it", () => {
    const email = renderNotification("challenge_received", { ...base, siteUrl: "not a url" })!;
    expect(email.html).not.toContain("href=");
  });
});
