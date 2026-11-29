import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FlashNotice } from "@/components/board/flash-notice";
import { FeltPage, FormError } from "@/components/felt";
import { createUserClient } from "@/lib/supabase/server";
import { groupChallenges, type ChallengeInbox } from "@/server/ladder/challenges-view";
import { ladderErrorMessage } from "@/server/ladder/errors";
import { groupMatches, type MatchInbox } from "@/server/ladder/matches";
import { getMyChallenges, getMyMatches } from "@/server/ladder/queries";
import {
  ChallengedYouSection,
  RecentChallengesSection,
  YouChallengedSection,
} from "../challenges/challenge-list";
import { currentUserAndPlayer } from "../join/current";
import { DoneSection, WaitingForThemSection, WaitingForYouSection } from "./match-list";

export const metadata: Metadata = { title: "Matches · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  result_confirmed: "Result confirmed. The ladder has been updated.",
  result_disputed: "Result disputed. Staff will take a look.",
  challenge_withdrawn: "Challenge withdrawn.",
};

/** Results to confirm and challenges, on one page. /challenges redirects here. */
export default async function MatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect("/login?next=/matches");
  if (!playerId) redirect("/join");

  const { notice: rawNotice } = await searchParams;
  const noticeKey = Array.isArray(rawNotice) ? rawNotice[0] : rawNotice;
  const notice = noticeKey && Object.hasOwn(NOTICES, noticeKey) ? NOTICES[noticeKey] : null;

  // Public reads under RLS; the raw rows (with user ids) stay on the server.
  // Each inbox loads on its own, so one failing still shows the other.
  const supabase = await createUserClient();
  const now = new Date();
  const [matchesResult, challengesResult] = await Promise.allSettled([
    getMyMatches(supabase, playerId).then((rows) =>
      groupMatches(rows, { playerId, userId: user.id }, now),
    ),
    getMyChallenges(supabase, playerId).then((rows) => groupChallenges(rows, playerId, now)),
  ]);

  let matches: MatchInbox | null = null;
  let matchError: string | null = null;
  if (matchesResult.status === "fulfilled") matches = matchesResult.value;
  else {
    console.error("[matches] couldn't load matches", matchesResult.reason);
    matchError = ladderErrorMessage(matchesResult.reason);
  }

  let challenges: ChallengeInbox | null = null;
  if (challengesResult.status === "fulfilled") challenges = challengesResult.value;
  else console.error("[matches] couldn't load challenges", challengesResult.reason);

  return (
    <FeltPage
      title="Matches"
      intro={
        <>
          Challenge players from the{" "}
          <Link href="/" className="text-brass underline">
            board
          </Link>
          .
        </>
      }
      width="max-w-xl"
    >
      {notice && <FlashNotice message={notice} />}
      <div className="space-y-8">
        {!matches && <FormError>Couldn&apos;t load your matches: {matchError}</FormError>}
        {!challenges && (
          <FormError>Couldn&apos;t load your challenges. Try again in a moment.</FormError>
        )}
        {matches && <WaitingForYouSection waitingForYou={matches.waitingForYou} />}
        {challenges && <ChallengedYouSection challengedYou={challenges.challengedYou} />}
        {challenges && <YouChallengedSection youChallenged={challenges.youChallenged} />}
        {matches && <WaitingForThemSection waitingForThem={matches.waitingForThem} />}
        {matches && <DoneSection recent={matches.recent} />}
        {challenges && <RecentChallengesSection recent={challenges.recent} />}
      </div>
    </FeltPage>
  );
}
