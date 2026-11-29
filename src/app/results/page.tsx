import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage, FormError } from "@/components/felt";
import { requireSignedIn } from "@/app/join/signed-in";
import { ResultList } from "./result-list";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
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
} from "@/server/ladder/results";

export const metadata: Metadata = { title: "Results · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; before?: string | string[] }>;
}) {
  const params = await searchParams;
  await requireSignedIn(resultsHref(parseResultFilter(params.status), parseCursor(params.before)));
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
        <ResultList rows={rows} />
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
