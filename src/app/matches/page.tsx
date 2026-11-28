import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FeltPage, FormError } from "@/components/felt";
import { createUserClient } from "@/lib/supabase/server";
import { ladderErrorMessage } from "@/server/ladder/errors";
import { groupMatches, type MatchInbox } from "@/server/ladder/matches";
import { getMyMatches } from "@/server/ladder/queries";
import { currentUserAndPlayer } from "../join/current";
import { MatchList } from "./match-list";

export const metadata: Metadata = { title: "Matches · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  result_confirmed: "Result confirmed. The ladder has been updated.",
  result_disputed: "Result disputed. Staff will take a look.",
};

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

  let inbox: MatchInbox | null = null;
  let loadError: string | null = null;
  try {
    // Public reads under RLS; the raw rows (with user ids) stay on the server.
    const rows = await getMyMatches(await createUserClient(), playerId);
    inbox = groupMatches(rows, { playerId, userId: user.id }, new Date());
  } catch (e) {
    console.error("[matches] couldn't load matches", e);
    loadError = ladderErrorMessage(e);
  }

  return (
    <FeltPage title="Matches" width="max-w-xl">
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-md border border-brass/60 bg-brass/15 px-3 py-2 text-sm font-medium"
        >
          {notice}
        </p>
      )}
      {inbox ? (
        <MatchList {...inbox} />
      ) : (
        <FormError>Couldn&apos;t load your matches: {loadError}</FormError>
      )}
    </FeltPage>
  );
}
