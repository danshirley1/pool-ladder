import "server-only";
import { redirect } from "next/navigation";
import { joinGateHref } from "@/server/ladder/public-paths";
import { currentUserAndPlayer } from "./current";

/** True only for a readable session; errors count as signed out. */
export async function isSignedIn(where: string): Promise<boolean> {
  try {
    return !!(await currentUserAndPlayer()).user;
  } catch (e) {
    console.error(`[${where}] couldn't read the session`, e);
    return false;
  }
}

/**
 * Page guard behind the middleware allowlist: a logged-out visitor goes to the sign-up gate before
 * anything (names included) is loaded. `next` is the page they asked for, query included.
 */
export async function requireSignedIn(next: string): Promise<void> {
  if (!(await isSignedIn(next.split("?")[0] ?? next))) redirect(joinGateHref(next));
}
