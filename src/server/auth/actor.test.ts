import { describe, expect, it } from "vitest";
import { actorFromRows, playerActorFromRows } from "./actor";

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

  it("treats a super admin as staff (the role doesn't change the actor)", () => {
    expect(
      actorFromRows({ userId: "u4", isStaff: true, staffRole: "super_admin", playerId: "p4" }),
    ).toEqual({ kind: "staff", userId: "u4" });
  });

  it("returns null when the user is neither staff nor a player", () => {
    expect(actorFromRows({ userId: "u3", isStaff: false, playerId: null })).toBeNull();
  });
});

describe("playerActorFromRows", () => {
  it("gives a staff user who is also a player a player actor", () => {
    expect(playerActorFromRows({ userId: "u1", isStaff: true, playerId: "p1" } as never)).toEqual({
      kind: "player",
      userId: "u1",
      playerId: "p1",
    });
  });

  it("gives a plain player a player actor", () => {
    expect(playerActorFromRows({ userId: "u2", playerId: "p2" })).toEqual({
      kind: "player",
      userId: "u2",
      playerId: "p2",
    });
  });

  it("returns null without a player row, staff or not", () => {
    expect(playerActorFromRows({ userId: "u3", playerId: null })).toBeNull();
    expect(
      playerActorFromRows({ userId: "u4", isStaff: true, playerId: null } as never),
    ).toBeNull();
  });
});
