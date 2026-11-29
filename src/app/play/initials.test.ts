import { describe, expect, it } from "vitest";
import { filterByName, initials } from "./initials";

describe("initials", () => {
  it("takes first and last word", () => {
    expect(initials("Ann Lee")).toBe("AL");
    expect(initials("Mary Jane Smith")).toBe("MS");
  });
  it("handles one word, spaces and empty", () => {
    expect(initials("cher")).toBe("C");
    expect(initials("  dan   1 ")).toBe("D1");
    expect(initials("   ")).toBe("?");
  });
  it("keeps non-ASCII letters whole", () => {
    expect(initials("Élodie Ñuñez")).toBe("ÉÑ");
  });
});

describe("filterByName", () => {
  const list = [{ name: "Priya Shah" }, { name: "Mo Khan" }, { name: "Sam Okafor" }];
  it("returns everyone for a blank query", () => {
    expect(filterByName(list, "  ")).toHaveLength(3);
  });
  it("matches case-insensitively anywhere in the name", () => {
    expect(filterByName(list, "KHA").map((p) => p.name)).toEqual(["Mo Khan"]);
    expect(filterByName(list, "a").map((p) => p.name)).toEqual([
      "Priya Shah",
      "Mo Khan",
      "Sam Okafor",
    ]);
  });
});
