import { describe, expect, it } from "vitest";
import { decideNotification } from "./decide";

const email = "amy@example.test";

describe("decideNotification", () => {
  it("skips unknown kinds", () => {
    expect(decideNotification({ kind: "carrier_pigeon", recipientEmail: email })).toEqual({
      action: "skip",
      reason: "unknown_kind",
    });
  });

  it.each(["challenge_received", "challenge_reminder"])(
    "sends %s only while the challenge is open",
    (kind) => {
      expect(decideNotification({ kind, challengeStatus: "open", recipientEmail: email })).toEqual({
        action: "send",
      });
      for (const status of ["withdrawn", "played", "forfeited", null]) {
        expect(
          decideNotification({ kind, challengeStatus: status, recipientEmail: email }),
        ).toEqual({ action: "skip", reason: "challenge_closed" });
      }
    },
  );

  it.each(["result_confirm_request", "result_confirm_reminder"])(
    "sends %s only while the match is pending",
    (kind) => {
      expect(decideNotification({ kind, matchStatus: "pending", recipientEmail: email })).toEqual({
        action: "send",
      });
      for (const status of ["confirmed", "conceded", "disputed", "void", null]) {
        expect(decideNotification({ kind, matchStatus: status, recipientEmail: email })).toEqual({
          action: "skip",
          reason: "match_settled",
        });
      }
    },
  );

  it("still sends notices about closed things", () => {
    expect(
      decideNotification({
        kind: "challenge_forfeited",
        challengeStatus: "forfeited",
        recipientEmail: email,
      }),
    ).toEqual({ action: "send" });
    expect(
      decideNotification({
        kind: "result_auto_conceded",
        matchStatus: "conceded",
        recipientEmail: email,
      }),
    ).toEqual({ action: "send" });
  });

  it("skips recipients without an email (managed players)", () => {
    expect(
      decideNotification({
        kind: "challenge_received",
        challengeStatus: "open",
        recipientEmail: null,
      }),
    ).toEqual({ action: "skip", reason: "no_email" });
    expect(decideNotification({ kind: "slip_warning" })).toEqual({
      action: "skip",
      reason: "no_email",
    });
  });

  it("checks staleness before email, so stale rows report the real reason", () => {
    expect(
      decideNotification({ kind: "challenge_reminder", challengeStatus: "withdrawn" }),
    ).toMatchObject({ reason: "challenge_closed" });
  });
});
