import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it.each(["/", "/ladder", "/matches/123?tab=pending", "/a/b#section"])("allows %s", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each([
    ["absolute http URL", "http://evil.example/x"],
    ["absolute https URL", "https://evil.example"],
    ["protocol-relative //host", "//evil.example/x"],
    ["backslash /\\host", "/\\evil.example"],
    ["mixed /\\/host", "/\\/evil.example"],
    ["javascript: URL", "javascript:alert(1)"],
    ["javascript: with leading slash trick", "/javascript:alert(1)//\\"],
    ["relative without slash", "ladder"],
    ["empty string", ""],
    ["tab-smuggled //", "/\t/evil.example"],
    ["newline", "/ok\n"],
  ])("rejects %s", (_label, input) => {
    expect(safeNext(input)).toBeNull();
  });

  it.each([null, undefined, 42, {}])("rejects non-string %s", (input) => {
    expect(safeNext(input)).toBeNull();
  });
});
