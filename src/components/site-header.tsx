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
  } catch (e) {
    console.error("[header] couldn't load the signed-in user", e);
    return { email: null, onLadder: false };
  }
}

const outlineLink =
  "rounded border border-brass/60 px-2 py-1 text-brass hover:bg-felt-light focus-visible:outline-2 focus-visible:outline-brass";

export async function SiteHeader() {
  const { email, onLadder } = await headerState();

  return (
    <header className="border-b border-brass/40 bg-felt-dark text-cream">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="font-bold tracking-tight text-brass hover:text-cream">
          Hove Park Tavern Ladder
        </Link>
        {email ? (
          <nav aria-label="Account" className="flex flex-wrap items-center gap-2 text-sm">
            {onLadder ? (
              <Link href="/report" className={outlineLink}>
                Report a result
              </Link>
            ) : (
              <Link
                href="/join"
                className="rounded bg-brass px-2 py-1 font-semibold text-felt-dark hover:bg-brass-dark"
              >
                Join the ladder
              </Link>
            )}
            <span className="hidden text-cream/70 sm:inline">{email}</span>
            <form action={logout}>
              <button type="submit" className={outlineLink}>
                Log out
              </button>
            </form>
          </nav>
        ) : (
          <Link href="/login" className={`${outlineLink} text-sm`}>
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
