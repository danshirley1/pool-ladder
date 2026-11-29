import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { PublicResultRow, ResultRow } from "@/server/ladder/results";

/**
 * The results list: cards on phones, a table on md+. Shared by /results and /staff/results.
 * `actions` (staff only) adds a per-row actions slot; without it the markup is the public one.
 */

type Actions = Record<string, ReactNode>;

const TONE: Record<ResultRow["tone"], string> = {
  void: "border-cream/30 bg-cream/5 text-cream/70",
  confirmed: "border-brass/70 bg-brass/20 text-brass",
  waiting: "border-cream/40 bg-cream/10 text-cream",
  disputed: "border-destructive/60 bg-destructive/15 text-destructive",
};

function StatusBadge({ r }: { r: PublicResultRow }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-auto min-h-5 py-0.5 text-left whitespace-normal", TONE[r.tone])}
    >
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
function ResultCards({ rows, actions }: { rows: PublicResultRow[]; actions?: Actions }) {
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
            {actions?.[r.id]}
          </Card>
        </li>
      ))}
    </ol>
  );
}

/** md and up: a table. */
function ResultTable({ rows, actions }: { rows: PublicResultRow[]; actions?: Actions }) {
  return (
    <Card className="hidden overflow-hidden bg-felt-dark/60 py-0 ring-brass/30 md:flex">
      <Table>
        <TableHeader>
          <TableRow className="border-brass/40 hover:bg-transparent">
            {[
              ...["Date", "Winner", "Score", "Loser", "Status"],
              ...(actions ? ["Actions"] : []),
            ].map((h) => (
              <TableHead
                key={h}
                scope="col"
                className={cn(
                  "text-xs font-semibold tracking-wide text-brass uppercase",
                  h === "Score" && "text-center",
                  h === "Actions" && "w-44 min-w-44",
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
              {actions && (
                <TableCell className="w-44 min-w-44 align-top whitespace-normal">
                  {actions[r.id]}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

export function ResultList({ rows, actions }: { rows: PublicResultRow[]; actions?: Actions }) {
  return (
    <>
      <ResultCards rows={rows} actions={actions} />
      <ResultTable rows={rows} actions={actions} />
    </>
  );
}
