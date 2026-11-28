import { describe, expect, it } from "vitest";
import { challengeGapText, confirmWindowText, joinUrl, numberWord, playWindowText } from "./copy";

describe("challengeGapText", () => {
  it.each([
    [1, "one place above you"],
    [2, "up to two places above you"],
    [3, "up to three places above you"],
    [10, "up to ten places above you"],
    [11, "up to 11 places above you"],
  ])("%d → %s", (n, text) => {
    expect(challengeGapText(n)).toBe(text);
  });
});

describe("numberWord", () => {
  it("uses words for 0–10 and digits otherwise", () => {
    expect(numberWord(0)).toBe("zero");
    expect(numberWord(7)).toBe("seven");
    expect(numberWord(12)).toBe("12");
    expect(numberWord(2.5)).toBe("2.5");
    expect(numberWord(-1)).toBe("-1");
  });
});

describe("confirmWindowText", () => {
  it("is singular for 1 and plural otherwise", () => {
    expect(confirmWindowText(1)).toBe("1 day");
    expect(confirmWindowText(2)).toBe("2 days");
    expect(confirmWindowText(7)).toBe("7 days");
    expect(confirmWindowText(0)).toBe("0 days");
  });
});

describe("joinUrl", () => {
  it("builds origin + /join", () => {
    expect(joinUrl("https://ladder.example.com")).toBe("https://ladder.example.com/join");
    expect(joinUrl("https://ladder.example.com/some/path?x=1")).toBe(
      "https://ladder.example.com/join",
    );
    expect(joinUrl("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000/join");
  });

  it.each([undefined, null, "", "not a url", "javascript:alert(1)", "ftp://example.com"])(
    "is null for %j",
    (v) => {
      expect(joinUrl(v)).toBeNull();
    },
  );
});

describe("playWindowText", () => {
  it.each([1, 2, 7, 14])("matches confirmWindowText for %d", (d) => {
    expect(playWindowText(d)).toBe(confirmWindowText(d));
  });
});
