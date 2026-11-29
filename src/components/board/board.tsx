"use client";

import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { ChallengeCell } from "./challenge-cell";
import { toBoardView, type BoardResponse, type BoardViewRow } from "./view-model";

const POLL_MS = 15_000;

/** Brass / silver / bronze chips for the top three. */
const PODIUM: Record<number, string> = {
  1: "bg-brass text-felt-dark",
  2: "bg-[#c9ced6] text-felt-dark",
  3: "bg-[#c0834a] text-felt-dark",
};

function Rank({ position }: { position: number }) {
  return (
    <span
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-full font-display text-lg font-bold tabular-nums",
        PODIUM[position] ?? "text-cream",
      )}
    >
      {position}
    </span>
  );
}

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, BoardViewRow>();
const columns = helper.columns([
  helper.accessor("position", {
    header: "Pos",
    cell: (info) => <Rank position={info.getValue()} />,
  }),
  helper.accessor("displayName", {
    header: "Player",
    cell: (info) => {
      const r = info.row.original;
      return (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{r.displayName}</span>
          {r.isMe && <Badge className="font-bold">You</Badge>}
          {r.managed && (
            <span className="rounded border border-cream/30 px-1.5 py-0.5 text-xs text-cream/80">
              staff-managed
            </span>
          )}
        </span>
      );
    },
  }),
  helper.display({
    id: "challenge",
    header: () => <span className="sr-only">Challenge</span>,
    cell: (info) => <ChallengeCell r={info.row.original} />,
  }),
  helper.accessor("lastPlayed", {
    header: "Last played",
    cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
  }),
]);

/** Secondary columns hidden on phones, so the board fits 360px with no sideways scroll. */
const HIDE_ON_MOBILE = new Set(["lastPlayed"]);

/** Same text on server and client: a fixed time zone and locale. */
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  hour: "2-digit",
  minute: "2-digit",
});

async function fetchBoard(): Promise<BoardResponse> {
  const res = await fetch("/api/board", { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error ?? "Couldn't refresh the board");
  return body as BoardResponse;
}

export function Board({ initial, loadedAt }: { initial: BoardResponse; loadedAt: number }) {
  const query = useQuery({
    queryKey: ["board"],
    queryFn: fetchBoard,
    initialData: initial,
    initialDataUpdatedAt: loadedAt,
    staleTime: POLL_MS,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });

  // Format relative to when the data was fetched, so server and client render the same text.
  const data = useMemo(
    () => toBoardView(query.data, query.dataUpdatedAt),
    [query.data, query.dataUpdatedAt],
  );
  const table = useTable({ features, columns, data, getRowId: (r) => r.playerId });
  const hide = (id: string) => (HIDE_ON_MOBILE.has(id) ? "hidden sm:table-cell" : undefined);

  return (
    <div className="space-y-2">
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t refresh the board. Showing the last update.
        </p>
      )}
      {/* overflow-visible so the header row can stick under the site header. */}
      <Card className="overflow-visible bg-felt-dark/70 py-0 ring-brass/30">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="px-3 pt-3 pb-1 text-left text-xs text-muted-foreground">
            Ladder standings. Updates every 15 seconds.{" "}
            <span className="whitespace-nowrap">
              Last updated {clock.format(query.dataUpdatedAt)}
              {query.isFetching ? " · refreshing" : ""}
            </span>
          </caption>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="border-brass/40 hover:bg-transparent">
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    scope="col"
                    className={cn(
                      "bg-felt-dark text-xs font-semibold tracking-wide text-brass uppercase md:sticky md:top-14 md:z-10",
                      hide(header.column.id),
                    )}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => {
              const r = row.original;
              return (
                <TableRow
                  key={row.id}
                  aria-current={r.isMe ? "true" : undefined}
                  className={cn(
                    "border-cream/10",
                    r.isMe
                      ? "bg-brass/20 hover:bg-brass/25"
                      : r.challengeable
                        ? "bg-cream/5 shadow-[inset_3px_0_0_var(--color-brass)]"
                        : "hover:bg-felt-light/30",
                  )}
                >
                  {row.getAllCells().map((cell) =>
                    cell.column.id === "displayName" ? (
                      <th
                        key={cell.id}
                        scope="row"
                        className="w-full px-2 py-2.5 text-left font-normal"
                      >
                        <table.FlexRender cell={cell} />
                      </th>
                    ) : (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          "py-2.5",
                          cell.column.id === "challenge" && "text-right",
                          hide(cell.column.id),
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ),
                  )}
                </TableRow>
              );
            })}
            {data.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  Nobody on the ladder yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </table>
      </Card>
    </div>
  );
}
