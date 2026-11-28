import Link from "next/link";
import { connection } from "next/server";
import { logout } from "@/app/auth/logout/actions";
import { currentUserAndPlayer } from "@/app/join/current";
import { createUserClient } from "@/lib/supabase/server";
import { countOpenChallengesAgainst, countWaitingForMe } from "@/server/ladder/queries";

type HeaderState = {
  email: string | null;
  onLadder: boolean;
  waiting: number;
  challenged: number;
  isStaff: boolean;
};

async function headerState(): Promise<HeaderState> {
  // Opt into dynamic rendering before touching env/cookies, so `next build` works without env vars.
  await connection();
  try {
    const { user, playerId } = await currentUserAndPlayer();
    if (!user) return { email: null, onLadder: false, waiting: 0, challenged: 0, isStaff: false };
    const email = user.email ?? "Logged in";
    const supabase = await createUserClient();
    // RLS lets a user see only their own staff_members row.
    const { data: staffRow } = await supabase
      .from("staff_members")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    const isStaff = !!staffRow;
    if (!playerId) return { email, onLadder: false, waiting: 0, challenged: 0, isStaff };
    let waiting = 0;
    let challenged = 0;
    try {
      [waiting, challenged] = await Promise.all([
        countWaitingForMe(supabase, { playerId, userId: user.id }),
        countOpenChallengesAgainst(supabase, playerId),
      ]);
    } catch (e) {
      console.error("[header] couldn't count matches/challenges waiting", e);
    }
    return { email, onLadder: true, waiting, challenged, isStaff };
  } catch (e) {
    console.error("[header] couldn't load the signed-in user", e);
    return { email: null, onLadder: false, waiting: 0, challenged: 0, isStaff: false };
  }
}

const outlineLink =
  "rounded border border-brass/60 px-2 py-1 text-brass hover:bg-felt-light focus-visible:outline-2 focus-visible:outline-brass";

export async function SiteHeader() {
  const { email, onLadder, waiting, challenged, isStaff } = await headerState();

  return (
    <header className="border-b border-brass/40 bg-felt-dark text-cream">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-bold tracking-tight text-brass hover:text-cream">
            Hove Park Tavern Ladder
          </Link>
          <Link
            href="/results"
            className="text-sm text-cream/80 underline-offset-4 hover:text-brass hover:underline"
          >
            Results
          </Link>
          <Link
            href="/prizes"
            className="text-sm text-cream/80 underline-offset-4 hover:text-brass hover:underline"
          >
            Prizes
          </Link>
          <Link
            href="/how-it-works"
            className="text-sm text-cream/80 underline-offset-4 hover:text-brass hover:underline"
          >
            How it works
          </Link>
        </div>
        {email ? (
          <nav aria-label="Account" className="flex flex-wrap items-center gap-2 text-sm">
            {isStaff && (
              <Link
                href="/staff"
                className="rounded bg-brass px-2 py-1 font-semibold text-felt-dark hover:bg-brass-dark"
              >
                Staff
              </Link>
            )}
            {onLadder ? (
              <>
                <Link href="/matches" className={`${outlineLink} inline-flex items-center gap-1.5`}>
                  Matches
                  {waiting > 0 && (
                    <span className="rounded-full bg-brass px-1.5 text-xs font-bold text-felt-dark">
                      {waiting}
                      <span className="sr-only"> waiting for you</span>
                    </span>
                  )}
                </Link>
                <Link
                  href="/play"
                  className="rounded bg-brass px-3 py-1 font-bold text-felt-dark hover:bg-brass-dark focus-visible:outline-2 focus-visible:outline-cream"
                >
                  Play
                </Link>
                <Link
                  href="/challenges"
                  className={`${outlineLink} inline-flex items-center gap-1.5`}
                >
                  Challenges
                  {challenged > 0 && (
                    <span className="rounded-full bg-brass px-1.5 text-xs font-bold text-felt-dark">
                      {challenged}
                      <span className="sr-only"> open against you</span>
                    </span>
                  )}
                </Link>
                <Link href="/report" className={outlineLink}>
                  Report a result
                </Link>
              </>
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
