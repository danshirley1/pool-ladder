import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FeltPage, FormError } from "@/components/felt";
import { createUserClient } from "@/lib/supabase/server";
import { groupChallenges, type ChallengeInbox } from "@/server/ladder/challenges-view";
import { getMyChallenges } from "@/server/ladder/queries";
import { currentUserAndPlayer } from "../join/current";
import { ChallengeList } from "./challenge-list";

export const metadata: Metadata = { title: "Challenges · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  challenge_withdrawn: "Challenge withdrawn.",
};

export default async function ChallengesPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect("/login?next=/challenges");
  if (!playerId) redirect("/join");

  const { notice: raw } = await searchParams;
  const key = Array.isArray(raw) ? raw[0] : raw;
  const notice = key && Object.hasOwn(NOTICES, key) ? NOTICES[key] : null;

  let inbox: ChallengeInbox | null = null;
  try {
    inbox = groupChallenges(
      await getMyChallenges(await createUserClient(), playerId),
      playerId,
      new Date(),
    );
  } catch (e) {
    console.error("[challenges] couldn't load challenges", e);
  }

  return (
    <FeltPage
      title="Challenges"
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
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-md border border-brass/60 bg-brass/15 px-3 py-2 text-sm font-medium"
        >
          {notice}
        </p>
      )}
      {inbox ? (
        <ChallengeList {...inbox} />
      ) : (
        <FormError>Couldn&apos;t load your challenges. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
