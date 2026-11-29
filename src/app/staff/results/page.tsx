import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { FlashNotice } from "@/components/board/flash-notice";
import { FeltPage, FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createUserClient } from "@/lib/supabase/server";
import { getLatestSettledMatchId, getResults, getStaffQueue } from "@/server/ladder/queries";
import { londonDate } from "@/server/ladder/report";
import {
  encodeCursor,
  parseCursor,
  toResultRow,
  type ResultCursor,
  type ResultRaw,
  type ResultStatus,
} from "@/server/ladder/results";
import { reviseBlock } from "@/server/ladder/revise";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { ResultList } from "../../results/result-list";
import { toQueueRows, type QueueRow } from "@/server/ladder/queue";
import { staffPageGuard } from "../guard";
import { QueueList } from "./queue-list";
import { SettledActions } from "./settled-actions";

export const metadata: Metadata = { title: "Results · Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  result_entered: "Result entered. The ladder has been updated.",
  result_confirmed: "Result confirmed. The ladder has been updated.",
  result_voided: "Result voided. Nobody moved.",
  result_voided_settled: "Result voided. The ladder has been put back.",
  result_adjusted: "Result adjusted. The ladder has been updated.",
};

/** Settled results only: pending/disputed stay in the queue above. */
const SETTLED: ResultStatus[] = ["confirmed", "conceded", "void"];

function staffResultsHref(before?: ResultCursor | null): string {
  return before
    ? `/staff/results?before=${encodeURIComponent(encodeCursor(before))}`
    : "/staff/results";
}

export default async function StaffResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[]; before?: string | string[] }>;
}) {
  await staffPageGuard("/staff/results");
  const params = await searchParams;
  const { notice: raw } = params;
  const before = parseCursor(params.before);
  const key = Array.isArray(raw) ? raw[0] : raw;
  const notice = key && Object.hasOwn(NOTICES, key) ? NOTICES[key] : null;

  let rows: QueueRow[] | null = null;
  try {
    rows = toQueueRows(await getStaffQueue(await createUserClient()), new Date());
  } catch (e) {
    console.error("[staff] couldn't load the results queue", e);
  }

  // Staff see every name and score (no redaction), including void.
  let settled: ResultRaw[] | null = null;
  let next: ResultCursor | null = null;
  let latestSettledId: string | null = null;
  try {
    const db = await createUserClient();
    const [res, latest] = await Promise.all([
      getResults(db, { statuses: SETTLED, before }),
      getLatestSettledMatchId(db),
    ]);
    settled = res.rows;
    next = res.next;
    latestSettledId = latest;
  } catch (e) {
    console.error("[staff] couldn't load results", e);
  }
  const today = londonDate(new Date());
  const actions = Object.fromEntries(
    (settled ?? [])
      .filter((r) => r.status === "confirmed" || r.status === "conceded" || r.status === "void")
      .map((r) => [
        r.id,
        <SettledActions
          key={r.id}
          voided={r.status === "void"}
          block={reviseBlock(r.id, latestSettledId, r.status)}
          seed={{
            matchId: r.id,
            challengerId: r.challengerId,
            opponentId: r.opponentId,
            challengerName: r.challengerName,
            opponentName: r.opponentName,
            challengerWon: r.winnerId === r.challengerId,
            challengerFrames: r.challengerFrames,
            opponentFrames: r.opponentFrames,
            rules: r.rules,
            playedOn: londonDate(new Date(r.playedAt)),
            today,
          }}
        />,
      ]),
  );

  return (
    <FeltPage title="Results" width="xl">
      {notice && <FlashNotice message={notice} />}
      <Button asChild size="lg" className="mb-6">
        <Link href="/staff/results/new">
          <Plus aria-hidden />
          Enter a result
        </Link>
      </Button>
      <h2 className="mb-2 flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass">
        Waiting or disputed
        {rows && rows.length > 0 && (
          <Badge variant="secondary" className="font-sans">
            {rows.length}
          </Badge>
        )}
      </h2>
      {rows ? (
        <QueueList rows={rows} />
      ) : (
        <FormError>Couldn&apos;t load the queue. Try again in a moment.</FormError>
      )}

      <section aria-labelledby="settled-results" className="mt-10">
        <h2
          id="settled-results"
          className="mb-1 font-display text-xl font-bold tracking-wide text-brass"
        >
          Results
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Confirmed, conceded and void results, newest first. A voided result can be adjusted, which
          puts it back as confirmed and applies it to the current board. Only the most recent
          confirmed or conceded result can be adjusted or voided.
        </p>
        {!settled ? (
          <FormError>Couldn&apos;t load results. Try again in a moment.</FormError>
        ) : settled.length === 0 ? (
          <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
            <EmptyDescription className="text-cream/80">
              {before ? "No older results." : "No settled results yet."}
            </EmptyDescription>
          </Empty>
        ) : (
          <ResultList
            rows={settled.map((r) => ({ ...toResultRow(r), redacted: false as const }))}
            actions={actions}
          />
        )}
        {(next || before) && (
          <nav aria-label="More results" className="mt-4 flex justify-between gap-2">
            {before ? (
              <Button asChild variant="outline">
                <Link href={staffResultsHref()}>← Newest</Link>
              </Button>
            ) : (
              <span />
            )}
            {next && (
              <Button asChild variant="outline">
                <Link href={staffResultsHref(next)}>Older results →</Link>
              </Button>
            )}
          </nav>
        )}
      </section>
    </FeltPage>
  );
}
