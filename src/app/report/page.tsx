import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FeltPage } from "@/components/felt";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { createUserClient } from "@/lib/supabase/server";
import { LADDER_RULES } from "@/lib/ladder/rules";
import { reportableOpponents } from "@/server/ladder/board";
import { getBoardRows } from "@/server/ladder/queries";
import { londonDate, preselectOpponent } from "@/server/ladder/report";
import { currentUserAndPlayer } from "../join/current";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Report a result · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ opponent?: string | string[] }>;
}) {
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect("/login?next=/report");
  if (!playerId) redirect("/join");

  // Public reads under RLS: no service role needed.
  const rows = await getBoardRows(await createUserClient());
  const opponents = reportableOpponents(rows, playerId).map((r) => ({
    playerId: r.playerId,
    displayName: r.displayName,
    position: r.position,
  }));

  return (
    <FeltPage
      title="Report a result"
      intro={`Your opponent has ${LADDER_RULES.confirmDays} days to confirm it before it counts.`}
    >
      {opponents.length === 0 ? (
        <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
          <EmptyDescription className="text-cream/80">
            Nobody is close enough on the ladder to report a result against yet.
          </EmptyDescription>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href="/board">Back to the board</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ReportForm
          opponents={opponents}
          today={londonDate(new Date())}
          defaultOpponent={preselectOpponent((await searchParams).opponent, opponents)}
        />
      )}
    </FeltPage>
  );
}
