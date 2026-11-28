import Link from "next/link";
import { connection } from "next/server";
import { logout } from "@/app/auth/logout/actions";
import { currentUserAndPlayer } from "@/app/join/current";

async function headerState(): Promise<{ email: string | null; onLadder: boolean }> {
  // Opt into dynamic rendering before touching env/cookies, so `next build` works without env vars.
  await connection();
  try {
    const { user, playerId } = await currentUserAndPlayer();
    if (!user) return { email: null, onLadder: false };
    return { email: user.email ?? "Logged in", onLadder: playerId !== null };
  } catch {
    return { email: null, onLadder: false };
  }
}

export async function SiteHeader() {
  const { email, onLadder } = await headerState();

  return (
    <header className="bg-green-900 text-amber-300">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-bold tracking-tight hover:text-amber-200">
          Hove Park Tavern Ladder
        </Link>
        {email ? (
          <div className="flex items-center gap-3 text-sm">
            {!onLadder && (
              <Link
                href="/join"
                className="rounded bg-amber-300 px-2 py-1 font-semibold text-green-900 hover:bg-amber-200"
              >
                Join the ladder
              </Link>
            )}
            <span className="hidden text-amber-100/80 sm:inline">{email}</span>
            <form action={logout}>
              <button
                type="submit"
                className="rounded border border-amber-300/60 px-2 py-1 hover:bg-green-800"
              >
                Log out
              </button>
            </form>
          </div>
        ) : (
          <Link
            href="/login"
            className="rounded border border-amber-300/60 px-2 py-1 text-sm hover:bg-green-800"
          >
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
