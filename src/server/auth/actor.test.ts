import { describe, expect, it } from "vitest";
import { actorFromRows } from "./actor";

describe("actorFromRows", () => {
  it("returns staff when the user is staff only", () => {
    expect(actorFromRows({ userId: "u1", isStaff: true, playerId: null })).toEqual({
      kind: "staff",
      userId: "u1",
    });
  });

  it("prefers staff when the user is also a player", () => {
    expect(actorFromRows({ userId: "u1", isStaff: true, playerId: "p1" })).toEqual({
      kind: "staff",
      userId: "u1",
    });
  });

  it("returns player when the user has a player row", () => {
    expect(actorFromRows({ userId: "u2", isStaff: false, playerId: "p2" })).toEqual({
      kind: "player",
      userId: "u2",
      playerId: "p2",
    });
  });

  it("returns null when the user is neither staff nor a player", () => {
    expect(actorFromRows({ userId: "u3", isStaff: false, playerId: null })).toBeNull();
  });
});
