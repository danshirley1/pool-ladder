import { House } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { currentUserAndPlayer } from "@/app/join/current";
import { AccountMenu } from "@/components/nav/account-menu";
import { MobileMenu, MobileTabBar, type NavState } from "@/components/nav/mobile-nav";
import { NavLink } from "@/components/nav/nav-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createUserClient } from "@/lib/supabase/server";
import { countOpenChallengesAgainst, countWaitingForMe } from "@/server/ladder/queries";

type HeaderState = NavState;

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

const navLink =
  "rounded-md px-2 py-1.5 text-sm text-cream/80 transition-colors hover:text-brass focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:text-brass aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8";

function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <Badge className="h-5 min-w-5 px-1.5 font-bold">
      {count}
      <span className="sr-only"> {label}</span>
    </Badge>
  );
}

export async function SiteHeader() {
  const state = await headerState();
  const { email, onLadder, waiting, challenged, isStaff } = state;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-brass/40 bg-felt-dark/90 text-cream backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl 2xl:max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/"
              className="truncate rounded-md font-display text-xl font-bold tracking-wide text-brass hover:text-cream focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {/* Short title on small phones; earlier when logged out (Log in + Join take room). */}
              <span className={email ? "max-[379px]:hidden" : "max-[439px]:hidden"}>
                Hove Park Tavern Ladder
              </span>
              <span className={email ? "min-[380px]:hidden" : "min-[440px]:hidden"}>
                HPT Ladder
              </span>
            </Link>
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {/* Home (the welcome page) first in every state; current only on exactly "/". */}
              <NavLink href="/" exact className={`${navLink} inline-flex items-center gap-1.5`}>
                <House aria-hidden className="size-4" />
                Home
              </NavLink>
              {/* Logged out: no names anywhere, so no Results or Prizes. */}
              {email && (
                <>
                  <NavLink href="/results" className={navLink}>
                    Results
                  </NavLink>
                  <NavLink href="/prizes" className={navLink}>
                    Prizes
                  </NavLink>
                </>
              )}
              <NavLink href="/how-it-works" className={navLink}>
                How it works
              </NavLink>
            </nav>
          </div>

          <nav aria-label="Account" className="hidden items-center gap-2 md:flex">
            {email ? (
              <>
                {onLadder ? (
                  <>
                    <NavLink
                      href="/matches"
                      className={`${navLink} inline-flex items-center gap-1.5`}
                    >
                      Matches
                      <CountBadge count={waiting + challenged} label="waiting for you" />
                    </NavLink>
                    <NavLink href="/report" className={navLink}>
                      Report a result
                    </NavLink>
                    <Button asChild size="sm" className="px-5">
                      <Link href="/play">Play</Link>
                    </Button>
                  </>
                ) : (
                  <Button asChild size="sm">
                    <Link href="/join">Join the ladder</Link>
                  </Button>
                )}
                {isStaff && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/staff">Staff</Link>
                  </Button>
                )}
                <AccountMenu email={email} />
              </>
            ) : (
              <>
                <Button asChild size="sm" variant="outline">
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/join">Join the ladder</Link>
                </Button>
              </>
            )}
          </nav>

          <div className="flex items-center gap-1 md:hidden">
            {!email && (
              <>
                <Button asChild size="sm" variant="outline" className="max-[379px]:hidden">
                  <Link href="/login">Log in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/join">Join</Link>
                </Button>
              </>
            )}
            <MobileMenu {...state} />
          </div>
        </div>
      </header>
      {email && onLadder && <MobileTabBar waiting={waiting + challenged} />}
    </>
  );
}
