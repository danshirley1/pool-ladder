import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage, FormError } from "@/components/felt";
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
  disputed: "border-red-300/60 bg-red-950/50 text-red-100",
};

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
    <FeltPage title="Results" intro="Every result on the ladder, newest first." width="max-w-xl">
      <nav aria-label="Filter results" className="mb-4 flex flex-wrap gap-2">
        {RESULT_FILTERS.map((f) => (
          <Link
            key={f}
            href={resultsHref(f)}
            aria-current={f === filter ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              f === filter
                ? "border-brass bg-brass font-semibold text-felt-dark"
                : "border-brass/50 text-brass hover:bg-felt-light"
            }`}
          >
            {FILTER_LABEL[f]}
          </Link>
        ))}
      </nav>

      {loadError ? (
        <FormError>Couldn&apos;t load results. Try again in a moment.</FormError>
      ) : rows.length === 0 ? (
        <p className="text-sm text-cream/70">
          {before ? "No older results." : "No results yet."}{" "}
          {before && (
            <Link href={resultsHref(filter)} className="text-brass underline">
              Back to the newest
            </Link>
          )}
        </p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="rounded-md border border-cream/15 bg-felt-dark/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                {r.redacted ? (
                  <p className="font-semibold text-cream/80">{r.title}</p>
                ) : (
                  <p className="font-semibold">
                    <span className="text-brass">{r.winnerName}</span>{" "}
                    <span className="tabular-nums">
                      {r.winnerFrames}–{r.loserFrames}
                    </span>{" "}
                    {r.loserName}
                  </p>
                )}
                <span className={`rounded-full border px-2 py-0.5 text-xs ${TONE[r.tone]}`}>
                  {r.statusLabel}
                </span>
              </div>
              <p className="mt-1 text-sm text-cream/70">
                {r.redacted ? (
                  <>{r.playedOn} · Waiting for staff to decide</>
                ) : (
                  <>
                    {r.playedOn} · {r.rules}
                    {r.movement ? ` · ${r.movement}` : ""}
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}

      {(next || before) && (
        <nav aria-label="More results" className="mt-4 flex justify-between text-sm">
          {before ? (
            <Link href={resultsHref(filter)} className="text-brass underline">
              ← Newest
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={resultsHref(filter, next)} className="text-brass underline">
              Older results →
            </Link>
          )}
        </nav>
      )}
    </FeltPage>
  );
}
