import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage, FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { createUserClient } from "@/lib/supabase/server";
import { getResults } from "@/server/ladder/queries";
import {
  FILTER_LABEL,
  parseCursor,
  parseResultFilter,
  RESULT_FILTERS,
  resultsHref,
  statusesFor,
  toPublicResultRow,
  type ResultCursor,
  type PublicResultRow,
  type ResultRow,
} from "@/server/ladder/results";

export const metadata: Metadata = { title: "Results · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const TONE: Record<ResultRow["tone"], string> = {
  confirmed: "border-brass/70 bg-brass/20 text-brass",
  waiting: "border-cream/40 bg-cream/10 text-cream",
  disputed: "border-destructive/60 bg-destructive/15 text-destructive",
};

function StatusBadge({ r }: { r: PublicResultRow }) {
  return (
    <Badge variant="outline" className={cn("whitespace-normal", TONE[r.tone])}>
      {r.statusLabel}
    </Badge>
  );
}

/** Rules and movement, or the redacted wording. */
function details(r: PublicResultRow): string {
  if (r.redacted) return "Waiting for staff to decide";
  return `${r.rules}${r.movement ? ` · ${r.movement}` : ""}`;
}

function Score({ r }: { r: ResultRow }) {
  return (
    <span className="font-display text-xl font-bold whitespace-nowrap tabular-nums">
      {r.winnerFrames}–{r.loserFrames}
    </span>
  );
}

/** Phones: one card per result. */
function ResultCards({ rows }: { rows: PublicResultRow[] }) {
  return (
    <ol className="space-y-2 md:hidden">
      {rows.map((r) => (
        <li key={r.id}>
          <Card size="sm" className="border border-cream/15 bg-felt-dark/50 px-4 ring-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              {r.redacted ? (
                <p className="font-semibold text-cream/80">{r.title}</p>
              ) : (
                <p className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                  <span className="text-brass">{r.winnerName}</span>
                  <Score r={r} />
                  <span>{r.loserName}</span>
                </p>
              )}
              <StatusBadge r={r} />
            </div>
            <p className="text-muted-foreground">
              {r.playedOn} · {details(r)}
            </p>
          </Card>
        </li>
      ))}
    </ol>
  );
}

/** md and up: a table. */
function ResultTable({ rows }: { rows: PublicResultRow[] }) {
  return (
    <Card className="hidden overflow-hidden bg-felt-dark/60 py-0 ring-brass/30 md:flex">
      <Table>
        <TableHeader>
          <TableRow className="border-brass/40 hover:bg-transparent">
            {["Date", "Winner", "Score", "Loser", "Status"].map((h) => (
              <TableHead
                key={h}
                scope="col"
                className={cn(
                  "text-xs font-semibold tracking-wide text-brass uppercase",
                  h === "Score" && "text-center",
                )}
              >
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} className="border-cream/10 hover:bg-felt-light/30">
              <TableCell className="align-top text-muted-foreground">{r.playedOn}</TableCell>
              {r.redacted ? (
                <TableCell colSpan={3} className="align-top whitespace-normal">
                  <p className="font-semibold text-cream/80">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{details(r)}</p>
                </TableCell>
              ) : (
                <>
                  <TableCell className="align-top font-semibold whitespace-normal text-brass">
                    {r.winnerName}
                  </TableCell>
                  <TableCell className="text-center align-top">
                    <Score r={r} />
                  </TableCell>
                  <TableCell className="align-top whitespace-normal">
                    <p>{r.loserName}</p>
                    <p className="text-xs text-muted-foreground">{details(r)}</p>
                  </TableCell>
                </>
              )}
              <TableCell className="align-top">
                <StatusBadge r={r} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; before?: string | string[] }>;
}) {
  const params = await searchParams;
  const filter = parseResultFilter(params.status);
  const before = parseCursor(params.before);

  let rows: PublicResultRow[] = [];
  let next: ResultCursor | null = null;
  let loadError = false;
  try {
    // Public data under RLS; only display columns are selected.
    const res = await getResults(await createUserClient(), {
      statuses: statusesFor(filter),
      before,
    });
    // Disputed rows are redacted publicly (PROVISIONAL.publicResultsRedactDisputed).
    rows = res.rows.map((r) => toPublicResultRow(r));
    next = res.next;
  } catch (e) {
    console.error("[results] couldn't load results", e);
    loadError = true;
  }

  return (
    <FeltPage title="Results" intro="Every result on the ladder, newest first." width="lg">
      <nav aria-label="Filter results" className="mb-4 flex flex-wrap gap-2">
        {RESULT_FILTERS.map((f) => (
          <Button
            key={f}
            asChild
            size="sm"
            variant={f === filter ? "default" : "outline"}
            className="rounded-full"
          >
            <Link href={resultsHref(f)} aria-current={f === filter ? "page" : undefined}>
              {FILTER_LABEL[f]}
            </Link>
          </Button>
        ))}
      </nav>

      {loadError ? (
        <FormError>Couldn&apos;t load results. Try again in a moment.</FormError>
      ) : rows.length === 0 ? (
        <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
          <EmptyDescription className="text-cream/80">
            {before ? "No older results." : "No results yet."}
          </EmptyDescription>
          {before && (
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href={resultsHref(filter)}>Back to the newest</Link>
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <ResultCards rows={rows} />
          <ResultTable rows={rows} />
        </>
      )}

      {(next || before) && (
        <nav aria-label="More results" className="mt-4 flex justify-between gap-2">
          {before ? (
            <Button asChild variant="outline">
              <Link href={resultsHref(filter)}>← Newest</Link>
            </Button>
          ) : (
            <span />
          )}
          {next && (
            <Button asChild variant="outline">
              <Link href={resultsHref(filter, next)}>Older results →</Link>
            </Button>
          )}
        </nav>
      )}
    </FeltPage>
  );
}
