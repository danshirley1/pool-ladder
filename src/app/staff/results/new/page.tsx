import type { Metadata } from "next";
import { FeltPage, FormError } from "@/components/felt";
import { Card } from "@/components/ui/card";
import { createUserClient } from "@/lib/supabase/server";
import { LADDER_RULES } from "@/lib/ladder/rules";
import type { BoardRow } from "@/server/ladder/board";
import { getBoardRows } from "@/server/ladder/queries";
import { londonDate } from "@/server/ladder/report";
import { staffPageGuard } from "../../guard";
import { EntryForm } from "./entry-form";

export const metadata: Metadata = { title: "Enter a result · Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

export default async function StaffEnterResultPage() {
  await staffPageGuard("/staff/results/new");

  let rows: BoardRow[] | null = null;
  try {
    rows = await getBoardRows(await createUserClient());
  } catch (e) {
    console.error("[staff] couldn't load players", e);
  }
  const players = (rows ?? [])
    .filter((r) => r.active)
    .map((r) => ({
      playerId: r.playerId,
      displayName: r.displayName,
      position: r.position,
      managed: r.managed,
    }));

  return (
    <FeltPage
      title="Enter a result"
      width="md"
      intro={`Applies to the ladder straight away. Players must be within ${LADDER_RULES.maxChallengeGap} places of each other unless they have an open challenge.`}
    >
      {rows ? (
        <Card className="border border-brass/30 bg-felt-dark/70 px-5 py-6 ring-0">
          <EntryForm players={players} today={londonDate(new Date())} />
        </Card>
      ) : (
        <FormError>Couldn&apos;t load players. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
