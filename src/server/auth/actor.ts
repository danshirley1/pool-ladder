import type { Actor } from "@/server/ladder/service";

/**
 * Turn the signed-in user's rows into an Actor. Staff wins over player.
 * Returns null when the user is neither (kept outside Actor so service.ts
 * doesn't need a "none" branch).
 */
export function actorFromRows(rows: {
  userId: string;
  isStaff: boolean;
  playerId: string | null;
}): Actor | null {
  if (rows.isStaff) return { kind: "staff", userId: rows.userId };
  if (rows.playerId) return { kind: "player", userId: rows.userId, playerId: rows.playerId };
  return null;
}

/**
 * The user as a player, ignoring staff status: for player pages, where a staff
 * member who also plays acts like any other player. Null without a player row.
 */
export function playerActorFromRows(rows: {
  userId: string;
  playerId: string | null;
}): (Actor & { kind: "player" }) | null {
  return rows.playerId ? { kind: "player", userId: rows.userId, playerId: rows.playerId } : null;
}
