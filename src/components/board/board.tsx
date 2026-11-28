"use client";

import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { useMemo } from "react";
import { ChallengeCell } from "./challenge-cell";
import { toBoardView, type BoardResponse, type BoardViewRow } from "./view-model";

const POLL_MS = 15_000;

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, BoardViewRow>();
const columns = helper.columns([
  helper.accessor("position", {
    header: "Pos",
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
  }),
  helper.accessor("displayName", {
    header: "Player",
    cell: (info) => {
      const r = info.row.original;
      return (
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{r.displayName}</span>
          {r.isMe && (
            <span className="rounded bg-brass px-1.5 py-0.5 text-xs font-bold text-felt-dark">
              You
            </span>
          )}
          {r.managed && (
            <span className="rounded border border-cream/30 px-1.5 py-0.5 text-xs text-cream/80">
              staff-managed
            </span>
          )}
          {r.challengeable && (
            <span
              className="rounded border border-brass/60 px-1.5 py-0.5 text-xs text-brass"
              title="You can challenge this player"
            >
              can challenge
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
    cell: (info) => <span className="text-cream/80">{info.getValue()}</span>,
  }),
]);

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

  return (
    <div>
      {query.isError && (
        <p role="alert" className="mb-2 text-sm text-amber-300">
          Couldn&apos;t refresh the board. Showing the last update.
        </p>
      )}
      <table className="w-full border-collapse text-left">
        <caption className="mb-2 text-left text-sm text-cream/70">
          Ladder standings. Updates every 15 seconds.
        </caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} className="border-b border-brass/40">
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  className="px-2 py-2 text-xs font-semibold tracking-wide text-brass uppercase"
                >
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => {
            const r = row.original;
            return (
              <tr
                key={row.id}
                aria-current={r.isMe ? "true" : undefined}
                className={`border-b border-cream/10 ${
                  r.isMe
                    ? "bg-brass/20"
                    : r.challengeable
                      ? "bg-cream/5 shadow-[inset_3px_0_0_var(--color-brass)]"
                      : ""
                }`}
              >
                {row.getAllCells().map((cell) =>
                  cell.column.id === "displayName" ? (
                    <th key={cell.id} scope="row" className="px-2 py-2 text-left font-normal">
                      <table.FlexRender cell={cell} />
                    </th>
                  ) : (
                    <td key={cell.id} className="px-2 py-2 align-middle">
                      <table.FlexRender cell={cell} />
                    </td>
                  ),
                )}
              </tr>
            );
          })}
          {data.length === 0 && (
            <tr>
              <td colSpan={4} className="px-2 py-6 text-center text-cream/70">
                Nobody on the ladder yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
